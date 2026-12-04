using System.Reflection;
using Besitos;
using Besitos.Sqlite;

var expectedVersion = args[0];
foreach (var name in args.Skip(1))
{
    var assembly = Assembly.Load(name);
    var version = assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
    if (version?.Split('+')[0] != expectedVersion)
    {
        throw new InvalidOperationException($"{name} has version {version}. Expected {expectedVersion}.");
    }
}

var store = new SqliteQueueStore("Data Source=consumer.db");
await store.InitializeAsync();
var id = await store.EnqueueAsync(new Envelope("publish.verify", "sample"));
var item = await store.ClaimAsync("default", TimeSpan.FromMinutes(1));

if (item?.Id != id || item.LeaseToken is not Guid token ||
    await store.CompleteAsync(id, token) != MutationOutcome.Applied)
{
    throw new InvalidOperationException("The packaged SQLite provider failed to process the command.");
}
