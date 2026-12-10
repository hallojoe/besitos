# Besitos

**Small queue. Durable work. Your database.**

[Website](https://hallojoe.github.io/besitos/) · [Documentation](https://hallojoe.github.io/besitos/docs/) · [Build the website](website/README.md)

Besitos adds reliable background commands to your database or Azure Storage account.
Use SQLite, PostgreSQL, SQL Server, or Azure Storage Queues through the worker API.

- **Keep work safe.** Persist commands before execution. Recover expired leases after a crash.
- **Handle failure.** Use bounded retries, dead letters, and explicit replay.
- **Enqueue together.** Submit bounded batches. Database providers commit atomically.
- **Control capacity.** Run independent worker loops. Add processes when you need more consumers.
- **See what happens.** View live events, worker activity, and available queue statistics in the browser console.
- **Start deliberately.** Aspire starts the console. You choose which stores and workers to activate.
- **Keep your stack.** Use the library with an ordinary .NET host, without Aspire or the demo.

```csharp
builder.Services.AddSqliteQueue("Data Source=work.db");
builder.Services.AddQueueHandler<SendReceipt>("receipt.send.v1");
builder.Services.AddQueueWorker();

await queue.EnqueueAsync(new Envelope(
    Command: "receipt.send.v1",
    Payload: "{\"orderId\":42}",
    PayloadMediaType: "application/json"));
```

Commands keep their original text, media type, and metadata.
Delivery is **at least once**. Handlers must tolerate duplicate execution.
Optional [idempotency helpers](.github/docs/idempotent-handlers.md) support safe database handlers without changing the worker execution path.
The optional [handler catalogue](.github/docs/handler-catalogue.md) describes registered commands through code, HTTP, and the console.
The [protected email handler](.github/docs/protected-email.md) records recipient attempts and blocks uncertain SMTP resends for review.

[Configure providers and groups](.github/docs/provider-extensions.md) · [Azure Storage behavior](.github/docs/azure-storage.md) · [Start the demo](.github/docs/quickstart.md) · [Use the library](.github/docs/library.md) · [Read the test results](.github/docs/verification.md)

![Besitos queue console](.github/assets/console.png)

Supports .NET 10 and .NET 11. Designed for backlogs up to 100,000 items.
[Measured results](.github/docs/verification.md) describe the tested environment and limits.

### Queue groups, email, and benchmark views

The console now separates Operations and saved Benchmarks. Manual enqueue controls open in a modal.
Each provider has a default group and three email replicas. Mailpit captures generated test emails.

- [Configure groups and batch email](.github/docs/groups-and-email.md)
- [Interpret and reproduce benchmarks](.github/docs/benchmark-console.md)
