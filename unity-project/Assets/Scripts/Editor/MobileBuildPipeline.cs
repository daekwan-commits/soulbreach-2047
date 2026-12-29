#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Soulbreach.Editor
{
    public static class MobileBuildPipeline
    {
        private const string ArtDir = "Assets/Art/Generated";
        private const string MainScene = "Assets/Scenes/Halcyon9_Main.unity";

        [MenuItem("SOULBREACH/2. Optimize Mobile Textures (ASTC)")]
        public static void OptimizeMobileTexturesAstc()
        {
            if (!Directory.Exists(ArtDir))
            {
                Debug.LogWarning("[MobileBuildPipeline] Missing art folder: " + ArtDir);
                return;
            }

            string[] files = Directory.GetFiles(ArtDir, "*.png");
            int updated = 0;
            for (int i = 0; i < files.Length; i++)
            {
                string path = files[i].Replace("\\", "/");
                string fn = Path.GetFileName(path);
                TextureImporter importer = AssetImporter.GetAtPath(path) as TextureImporter;
                if (importer == null) continue;

                int maxSize = fn.Contains("billboard_holo_pack") ? 2048 : 1024;
                ApplyPlatformAstc(importer, "Android", maxSize);
                ApplyPlatformAstc(importer, "iPhone", maxSize);
                importer.SaveAndReimport();
                updated++;
            }

            Debug.Log("[MobileBuildPipeline] Applied ASTC 6x6 mobile overrides to " + updated + " textures.");
        }

        [MenuItem("SOULBREACH/3. Build Android AAB")]
        public static void BuildAndroidAabMenu()
        {
            string outPath = "Builds/Android/Soulbreach2047.aab";
            bool ok = BuildAndroidAab(outPath, PlayerSettings.bundleVersion);
            if (!ok) Debug.LogError("[MobileBuildPipeline] Android AAB build failed.");
        }

        [MenuItem("SOULBREACH/4. Build iOS Xcode Project")]
        public static void BuildIosMenu()
        {
            string outPath = "Builds/iOS";
            bool ok = BuildIosXcode(outPath, PlayerSettings.bundleVersion);
            if (!ok) Debug.LogError("[MobileBuildPipeline] iOS Xcode export failed.");
        }

        /// <summary>
        /// Headless CI entrypoint supporting -buildTarget Android|iOS -out &lt;path&gt; -appVersion &lt;ver&gt;.
        /// </summary>
        public static void RunBatchBuild()
        {
            string[] args = Environment.GetCommandLineArgs();
            string targetArg = GetArg(args, "-buildTarget", "Android");
            string outArg = GetArg(args, "-out", targetArg.Equals("iOS", StringComparison.OrdinalIgnoreCase)
                ? "Builds/iOS"
                : "Builds/Android/Soulbreach2047.aab");
            string versionArg = GetArg(args, "-appVersion", "0.1.0");

            OptimizeMobileTexturesAstc();

            bool success;
            if (targetArg.Equals("iOS", StringComparison.OrdinalIgnoreCase))
            {
                success = BuildIosXcode(outArg, versionArg);
            }
            else
            {
                success = BuildAndroidAab(outArg, versionArg);
            }

            if (Application.isBatchMode)
            {
                EditorApplication.Exit(success ? 0 : 1);
            }
        }

        private static bool BuildAndroidAab(string outputPath, string appVersion)
        {
            string dir = Path.GetDirectoryName(outputPath);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
            {
                Directory.CreateDirectory(dir);
            }

            PlayerSettings.bundleVersion = appVersion;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.targetSdkVersion = (AndroidSdkVersions)36;
            EditorUserBuildSettings.buildAppBundle = true;

            BuildPlayerOptions opts = new BuildPlayerOptions
            {
                scenes = GetBuildScenes(),
                locationPathName = outputPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            bool ok = report.summary.result == BuildResult.Succeeded;
            Debug.Log("[MobileBuildPipeline] Android AAB result=" + report.summary.result + " size=" + report.summary.totalSize + " bytes");
            return ok;
        }

        private static bool BuildIosXcode(string outputDir, string appVersion)
        {
            if (!Directory.Exists(outputDir))
            {
                Directory.CreateDirectory(outputDir);
            }

            PlayerSettings.bundleVersion = appVersion;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);

            BuildPlayerOptions opts = new BuildPlayerOptions
            {
                scenes = GetBuildScenes(),
                locationPathName = outputDir,
                target = BuildTarget.iOS,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            bool ok = report.summary.result == BuildResult.Succeeded;
            Debug.Log("[MobileBuildPipeline] iOS Xcode result=" + report.summary.result + " errors=" + report.summary.totalErrors);
            return ok;
        }

        private static void ApplyPlatformAstc(TextureImporter importer, string platform, int maxSize)
        {
            TextureImporterPlatformSettings settings = importer.GetPlatformTextureSettings(platform);
            settings.name = platform;
            settings.overridden = true;
            settings.maxTextureSize = maxSize;
            settings.format = TextureImporterFormat.ASTC_6x6;
            settings.textureCompression = TextureImporterCompression.Compressed;
            settings.compressionQuality = 50;
            importer.SetPlatformTextureSettings(settings);
        }

        private static string[] GetBuildScenes()
        {
            EditorBuildSettingsScene[] configured = EditorBuildSettings.scenes;
            if (configured != null && configured.Length > 0)
            {
                string[] list = new string[configured.Length];
                for (int i = 0; i < configured.Length; i++)
                {
                    list[i] = configured[i].path;
                }
                return list;
            }
            return new[] { MainScene };
        }

        private static string GetArg(string[] args, string flag, string fallback)
        {
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], flag, StringComparison.OrdinalIgnoreCase))
                {
                    return args[i + 1];
                }
            }
            return fallback;
        }
    }
}
#endif
