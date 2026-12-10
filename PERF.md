# Besitos performance review

Reviewed commit `3f2ac58` on 10 December 2026. This review covers queue storage, delivery, workers, protected email, demo telemetry, and benchmarks.

Rolling back a transaction let a replay deliver the same email again.
PostgreSQL claims and SQLite lease recovery had the largest measured delays. Both queries scanned thousands of ineligible rows.

## Implementation order by effort

Estimates include implementation and regression testing for one pull request. Within each range, correctness and measured impact break ties.
Azure renewal and initial submission use different operations. Each has its own fix.

| Order | Estimated effort | Fix | Verification |
|---:|---|---|---|
| 1 | ½–1 hour | Preserve protected email receipts after caller rollback | Replay one accepted email on PostgreSQL and SQL Server |
| 2 | ½–1 hour | Preserve SQL Server receipt cutoff precision | Prune receipts just before, at, and after the cutoff |
| 3 | ½–1 hour | Bound PostgreSQL claims by statement time | Check the delayed-backlog plan and skip locked rows |
| 4 | 1–2 hours | Reject incompatible worker groups sharing a queue | Reject different handler sets and accept identical replicas |
| 5 | 1–2 hours | Prepare relational submission batches once | Compare allocations and verify stable IDs during retries |
| 6 | 1–2 hours | Omit the body from Azure lease renewals | Check content, receipt rotation, and final settlement |
| 7 | 1–2 hours | Avoid renewal exceptions on short deliveries | Count cancellations and test shutdown and ownership loss |
| 8 | 1–2 hours | Align benchmark CLI and catalog success rules | Compare empty, partial, and complete runs |
| 9 | 2–4 hours | Report confirmed relational batch conflicts as rejected | Test deterministic rollback and ambiguous commit on three providers |
| 10 | 2–4 hours | Index SQLite lease recovery by queue | Measure recovery and write costs on an existing database |
| 11 | 2–4 hours | Reuse validated bytes for initial Azure sends | Check both size limits, allocations, and partial results |
| 12 | 2–4 hours | Drain full telemetry batches immediately | Measure drops and verify idle control messages |
| 13 | 4–8 hours | Combine SQL Server setup with hot commands | Count round trips and test both snapshot configurations |

## Ranked performance improvements

### 1. Bound PostgreSQL claims by statement time

An empty claim rejected all 100,000 rows scheduled for the next day. PostgreSQL evaluated `clock_timestamp()` as a filter during the index scan.
Changing only the candidate cutoff to `statement_timestamp()` let the existing index exclude every future row. [Claim SQL](src/Besitos.Postgres/PostgresQueueStore.cs#L46) · [PostgreSQL function volatility](https://www.postgresql.org/docs/18/xfunc-volatility.html)

| Empty claim, seven warm runs | Current | Statement-time cutoff |
|---|---:|---:|
| Median server execution | 134.393 ms | 0.218 ms |
| Median shared buffer hits | 101,043 | 6 |
| Rows removed by the time filter | 100,000 | 0 |

Use `date_trunc('milliseconds', statement_timestamp())` in the candidate lookup. Keep the final eligibility check and lease deadline on the live database clock.
Test a mix of ready, delayed, and locked rows. Check claim order and `SKIP LOCKED` behavior.

### 2. Index SQLite lease recovery by queue

Each delivery source checks for expired leases every second by default. The expiry index starts with state and time.
Recovery can scan expired leases from other queues and build a temporary sort. [Recovery query and indexes](src/Besitos.Sqlite/SqliteQueueStore.cs#L81) · [Recovery loop](src/Besitos.Delivery/StoreDeliverySource.cs#L73) · [Worker defaults](src/Besitos.Worker/QueueWorkerOptions.cs#L8)

| Leases per queue, two queues | Current median | With queue-specific index |
|---|---:|---:|
| 1,000 | 0.251 ms | 0.008 ms |
| 50,000 | 33.818 ms | 0.021 ms |

Only the other queue had expired leases. This index gave SQLite a covering range scan and removed the sort.

```sql
CREATE INDEX ix_queue_leased_until
ON queue_items(queue_name, lease_until, id)
WHERE state = 1;
```

Measure claim and renewal write costs before replacing the old index. Include an existing database in the migration test.

### 3. Prepare relational submission batches once

`SubmitBatchAsync` validates, serializes, hashes, deduplicates, and sorts its input. It then calls `EnqueueBatchAsync`, which repeats that work.
A prototype passed the prepared batch directly to the insertion routine. [Submission](src/Besitos.Storage/RelationalQueueStore.Capabilities.cs#L31) · [Insertion](src/Besitos.Storage/RelationalQueueStore.Batch.cs#L5) · [Batch preparation](src/Besitos.Storage/PreparedBatch.cs#L21)

Median SQLite allocations fell from **7.391 MiB to 4.965 MiB per call** with 100 fresh 24 KiB ASCII payloads.
Both versions confirmed every item in input order. Share preparation across both entry points. Keep generated IDs stable across retries.
Test conflicting IDs, cancellation before storage, and a lost commit response.

### 4. Combine SQL Server session setup with hot commands

A SqlClient trace recorded setup, claim, setup, and delete for one successful delivery.
Each connection checkout executes the isolation and lock-timeout settings separately. An empty claim also pays for setup. [Connection checkout](src/Besitos.Storage/RelationalQueueStore.cs#L227) · [SQL Server settings](src/Besitos.SqlServer/SqlServerQueueStore.cs#L28)

Send the settings and the claim or settlement statement in one SQL batch per operation.
Test with `READ_COMMITTED_SNAPSHOT` on and off. Verify the five-second lock timeout and ownership checks.
Count commands and measure p95 latency across a network connection.

### 5. Omit the message body from Azure lease renewals

Renewal encodes and uploads the envelope again. With a 24 KiB payload, the SDK sent a **33,399-byte request body**.
A visibility-only update sent **zero body bytes**. Azurite preserved the message and returned a new pop receipt. [Renewal](src/Besitos.AzureStorage/AzureStorageQueueStore.cs#L183) · [Receipt update](src/Besitos.AzureStorage/AzureStorageQueueStore.cs#L295) · [Azure Update Message](https://learn.microsoft.com/en-us/rest/api/storageservices/update-message)

Use the visibility-only overload for renewals. Save the new receipt and deadline. Continue writing updated bodies for retries and terminal transitions.
Verify repeated renewal, deletion with the newest receipt, and poison-message attempt counts against Azure Storage.

Initial sends also serialize the stored body twice. Reuse its validated bytes for the first upload.
Keep the separate batch byte limit and ordered partial results. [Initial size check and send](src/Besitos.AzureStorage/AzureStorageQueueStore.cs#L100) · [Batch submission](src/Besitos.AzureStorage/AzureStorageQueueStore.Capabilities.cs#L39)

### 6. Avoid one cancellation exception per short delivery

Settlement cancels the renewal timer. Awaiting that timer throws during normal completion.
An in-memory store recorded **1,000 cancellation exceptions for 1,000 successful deliveries**. No lease reached its renewal deadline. [Settlement](src/Besitos.Delivery/StoreDeliverySource.cs#L173) · [Renewal loop](src/Besitos.Delivery/StoreDeliverySource.cs#L198)

A prototype used a nonthrowing delay wait and checked the stop token before renewing. The same probe recorded zero exceptions.
Preserve timer and storage fault reporting. Benchmark through the delivery source and include long handlers, shutdown, and ownership loss.

### 7. Drain full demo telemetry batches immediately

After sending 100 events, each sender waits 100 ms. That caps one sender at 1,000 events per second before HTTP latency.
The archived 100,000-item run reported **37,924 dropped telemetry events**. The counter combines buffer overflow and HTTP failures. [Sender loop](src/Besitos.Demo.Worker/TelemetrySender.cs#L35) · [Recorded browser run](.github/measurements/browser-load-result.json#L25)

Send the next full batch immediately. Keep a timed heartbeat for idle workers and pause directives.
Count overflow and transport failures separately. Repeat the browser run and compare those counters alongside completed jobs.

## Reproduced bugs

### 1. High · Protected email receipts roll back with the caller

```csharp
using (new TransactionScope(TransactionScopeOption.Required, TransactionScopeAsyncFlowOption.Enabled))
{
    await sender.SendAsync(batch);
} // Disposing the scope rolls it back.
await sender.SendAsync(batch);
Assert.Single(smtp.Messages);
```

With one recipient and default Npgsql or SqlClient connections, this assertion saw two messages.
Both databases lost the first acceptance record. The loopback SMTP server accepted the replay. [Journal connection](src/Besitos.Email/RelationalEmailDeliveryJournal.cs#L173) · [SMTP submission](src/Besitos.Email/ProtectedMailKitBatchSender.cs#L90) · [Configured factories](src/Besitos.Demo.Worker/DemoEmailRegistration.cs#L36)

Suppress the ambient transaction while opening each fresh journal connection. A prototype retained the receipt on both providers.
The first send and its replay then produced one SMTP acceptance per provider. Add this case to the existing replay tests. [Replay tests](src/Besitos.Tests/ProtectedEmailTests.cs#L16)

### 2. High · A competing worker group can dead-letter a valid command

Two named groups used one SQLite store and queue, with different command sets. The group owning the submitted command was paused.
The active group claimed it and recorded `Unknown command` as permanent. The item went dead on attempt one. [Group validation](src/Besitos.Worker/QueueRuntime.cs#L92) · [Group handlers](src/Besitos.Worker/QueueRuntime.cs#L156) · [Dispatch](src/Besitos.Worker/QueueWorker.cs#L233)

Validate handler sets for groups sharing a configured store and queue before consumers start. Allow replicas with identical command sets.
Test both configurations and retain the existing guidance for separate hosts. [Replica configuration](.github/docs/handler-catalogue.md#L92)

### 3. High · SQL Server prunes receipts newer than the cutoff

`PruneAsync` passes an untyped UTC `DateTime`. SqlClient infers `datetime`, while the receipt column uses `datetime2(7)`.
A cutoff at `00:00:00.0020000` deleted a receipt at `00:00:00.0022000`. Removing its receipt allows the business operation to run again. [Cutoff parameter](src/Besitos.Storage/RelationalOperationExecutor.cs#L77) · [Column and prune predicate](src/Besitos.SqlServer/SqlServerOperationExecutor.cs#L19)

Bind the SQL Server cutoff as `DateTime2` with scale 7. Test receipts one tick before, exactly at, and one tick after the cutoff.
Only the first receipt should be deleted. [Existing queue parameter mapping](src/Besitos.Storage/QueueCommandFactory.cs#L25)

### 4. Medium · Known batch conflicts return an uncertain result

Submit one fresh ID beside a stored ID with a different payload. SQLite, PostgreSQL, and SQL Server returned `Unknown` for both.
All three preserved the original payload and rolled back the fresh insert. The conflict occurs before commit. [Conflict checks](src/Besitos.Storage/BatchInserter.cs#L46) · [Transaction boundary](src/Besitos.Storage/RelationalQueueStore.Batch.cs#L17) · [Result mapping](src/Besitos.Storage/RelationalQueueStore.Capabilities.cs#L40)

Distinguish a confirmed conflict rollback from an ambiguous commit. Return `Rejected` for the whole atomic batch after confirmed rollback.
Keep `Unknown` for a lost commit response. Test both outcomes on all three providers.

### 5. Low · The benchmark CLI and catalog disagree on success

On an empty SQLite queue, `--mode consume --count 10` completed zero items and exited successfully.
`BenchmarkCatalog.Parse` marked the same JSON as failed. Automated comparisons can accept an incomplete run. [Empty claim handling](src/Besitos.Benchmarks/Program.cs#L148) · [CLI exit check](src/Besitos.Benchmarks/Program.cs#L253) · [Catalog validation](src/Besitos.Demo.Web/BenchmarkCatalog.cs#L83)

Make an explicit expected count authoritative in both places. If draining until empty is supported, record that mode explicitly.
Test an empty queue, a partial drain, and an exact count with both validators.

## Verification

The Release build completed with zero warnings and errors. All 196 tests passed on .NET 10. All 196 passed on .NET 11.
The provider runs used SQLite 3.53.4, PostgreSQL 18.1, SQL Server 2022 CU22, and Azurite 3.35.0. [Provider test setup](.github/docs/verification.md#L24)

```sh
dotnet build Besitos.slnx -c Release
dotnet test src/Besitos.Tests -c Release --no-build
```

The probes used Release builds on .NET 11. PostgreSQL measurements used `EXPLAIN (ANALYZE, BUFFERS)` after `ANALYZE`. SQLite used its provider’s recovery statement with a 100-row limit.
Each timing used one warm-up and seven measured runs per variant.
Batch measurements alternated versions, used `GC.GetAllocatedBytesForCurrentThread()`, and verified thread continuity.
The telemetry count comes from the linked repository run. Production network latency and Azure service throughput still require deployment measurements.

| Performance priority | Count | Affected workload |
|---|---:|---|
| Critical | 2 | PostgreSQL delayed queues and SQLite recovery across busy queues |
| Moderate | 4 | Relational batches, SQL Server delivery, Azure renewals, and short handlers |
| Lower | 1 | Demo telemetry under sustained load |
