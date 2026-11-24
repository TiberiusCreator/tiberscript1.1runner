using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32;

[assembly: AssemblyTitle("microStudio game")]
[assembly: AssemblyProduct("microStudio game")]

static class Player
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int MessageBoxW(IntPtr owner, string text, string caption, uint type);

    [STAThread]
    static int Main()
    {
        string exe = Assembly.GetExecutingAssembly().Location;
        string dir = Path.GetDirectoryName(exe);
        string name = Path.GetFileNameWithoutExtension(exe);
        string page = Path.Combine(Path.Combine(dir, "game"), "index.html");
        if (!File.Exists(page))
        {
            MessageBoxW(IntPtr.Zero, "The game's files were not found. Keep the folder named game next to " + name + ".exe.", name, 0x10);
            return 1;
        }
        string browser = FindBrowser();
        if (browser == null)
        {
            MessageBoxW(IntPtr.Zero, name + " plays in Microsoft Edge, which was not found on this computer.", name, 0x10);
            return 1;
        }
        string profile = Path.Combine(Path.Combine(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "microStudio games"), Safe(name)), "browser");
        Directory.CreateDirectory(profile);
        string args = "--app=\"" + new Uri(page).AbsoluteUri + "\" --user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --window-size=1280,760";
        try
        {
            Process.Start(new ProcessStartInfo(browser, args) { UseShellExecute = false });
        }
        catch (Exception e)
        {
            MessageBoxW(IntPtr.Zero, name + " could not start Microsoft Edge: " + e.Message, name, 0x10);
            return 1;
        }
        return 0;
    }

    static string FindBrowser()
    {
        foreach (string exe in new string[] { "msedge.exe", "chrome.exe" })
        {
            foreach (RegistryKey hive in new RegistryKey[] { Registry.LocalMachine, Registry.CurrentUser })
            {
                try
                {
                    using (RegistryKey key = hive.OpenSubKey("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\" + exe))
                    {
                        string found = key == null ? null : key.GetValue("") as string;
                        if (found != null && File.Exists(found.Trim('"'))) return found.Trim('"');
                    }
                }
                catch (Exception) { }
            }
        }
        string[] places = {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86) + "\\Microsoft\\Edge\\Application\\msedge.exe",
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles) + "\\Microsoft\\Edge\\Application\\msedge.exe",
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) + "\\Microsoft\\Edge\\Application\\msedge.exe"
        };
        foreach (string place in places)
            if (File.Exists(place)) return place;
        return null;
    }

    static string Safe(string name)
    {
        StringBuilder b = new StringBuilder();
        foreach (char c in name)
            b.Append(Array.IndexOf(Path.GetInvalidFileNameChars(), c) >= 0 ? '_' : c);
        return b.Length > 0 ? b.ToString() : "game";
    }
}
