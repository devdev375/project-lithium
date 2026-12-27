using Core.Launcher.Hosting;
using System.Threading;

const string mutexName = @"Local\Core-Launcher";
using var launcherMutex = new Mutex(false, mutexName);
var ownsMutex = false;
LauncherHost? host = null;

try
{
    try
    {
        ownsMutex = launcherMutex.WaitOne(0);
    }
    catch (AbandonedMutexException)
    {
        ownsMutex = true;
    }

    if (!ownsMutex)
    {
        throw new InvalidOperationException("Close Core Launcher first, then click LAUNCH FORTNITE 11.50 again.");
    }

    host = new LauncherHost(LauncherPaths.Default);
    var build = host.Settings.FindSelectedBuild();
    if (build is null)
    {
        throw new InvalidOperationException("Core Launcher is not configured yet. Open Core Launcher, select your Fortnite 11.50 folder, finish setup, then close it and try again.");
    }

    if (build.Changelist != 11265652)
    {
        throw new InvalidOperationException($"Your Core Launcher profile is set to {build.Name} (CL-{build.Changelist}), not Fortnite 11.50. Select 11.50 in Core Launcher, close it, and try again.");
    }

    host.Start();
    await host.PlayAsync();

    if (host.Clients.Count == 0)
    {
        throw new InvalidOperationException("Core accepted the launch request but no Fortnite client process was reported.");
    }

    Console.WriteLine("GAME_STARTED");
    Console.Out.Flush();

    // Keep the Core host alive: it owns the backend, game process job object, DLL lifetime and hosted servers.
    while (host.Clients.Count > 0)
    {
        await Task.Delay(500);
    }

    return 0;
}
catch (Exception exception)
{
    Console.WriteLine("ERROR:" + exception.Message.Replace("\r", " ").Replace("\n", " "));
    Console.Out.Flush();
    return 1;
}
finally
{
    if (host is not null)
    {
        await host.DisposeAsync();
    }

    if (ownsMutex)
    {
        launcherMutex.ReleaseMutex();
    }
}
