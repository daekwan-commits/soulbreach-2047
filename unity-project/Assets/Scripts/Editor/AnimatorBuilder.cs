#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace Soulbreach.Editor
{
    public static class AnimatorBuilder
    {
        private const string AnimationDir = "Assets/Animation";
        private const string PlayerControllerPath = AnimationDir + "/Player_Halcyon.controller";
        private const string DroneControllerPath = AnimationDir + "/Drone_Enemy.controller";

        [MenuItem("SOULBREACH/5. Build Animator Controllers")]
        public static void BuildAllControllers()
        {
            EnsureFolder(AnimationDir);
            BuildPlayerController();
            BuildDroneController();
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[AnimatorBuilder] Built Player_Halcyon.controller and Drone_Enemy.controller under " + AnimationDir);
        }

        private static void BuildPlayerController()
        {
            RecreateController(PlayerControllerPath, out AnimatorController controller);
            controller.AddParameter("Speed", AnimatorControllerParameterType.Float);
            controller.AddParameter(new AnimatorControllerParameter
            {
                name = "IsGrounded",
                type = AnimatorControllerParameterType.Bool,
                defaultBool = true
            });
            controller.AddParameter("IsHoverbike", AnimatorControllerParameterType.Bool);
            controller.AddParameter("Dash", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("KatanaSlash", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("QuickhackCast", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("Hit", AnimatorControllerParameterType.Trigger);

            AnimatorStateMachine sm = controller.layers[0].stateMachine;
            AnimatorState locomotion = sm.AddState("Locomotion", new Vector3(260f, 120f, 0f));
            AnimatorState hoverbike = sm.AddState("HoverbikeRide", new Vector3(260f, 240f, 0f));
            AnimatorState dash = sm.AddState("Dash", new Vector3(540f, 20f, 0f));
            AnimatorState katana = sm.AddState("KatanaSlash", new Vector3(540f, 100f, 0f));
            AnimatorState quickhack = sm.AddState("QuickhackCast", new Vector3(540f, 180f, 0f));
            AnimatorState hit = sm.AddState("Hit", new Vector3(540f, 260f, 0f));

            sm.defaultState = locomotion;

            AddBoolTransition(locomotion, hoverbike, "IsHoverbike", true, 0.15f);
            AddBoolTransition(hoverbike, locomotion, "IsHoverbike", false, 0.15f);

            AddAnyTriggerTransition(sm, dash, "Dash", 0.05f);
            AddExitTransition(dash, locomotion, 0.85f, 0.10f);

            AddAnyTriggerTransition(sm, katana, "KatanaSlash", 0.05f);
            AddExitTransition(katana, locomotion, 0.90f, 0.10f);

            AddAnyTriggerTransition(sm, quickhack, "QuickhackCast", 0.06f);
            AddExitTransition(quickhack, locomotion, 0.90f, 0.10f);

            AddAnyTriggerTransition(sm, hit, "Hit", 0.04f);
            AddExitTransition(hit, locomotion, 0.82f, 0.10f);

            EditorUtility.SetDirty(controller);
        }

        private static void BuildDroneController()
        {
            RecreateController(DroneControllerPath, out AnimatorController controller);
            controller.AddParameter("Speed", AnimatorControllerParameterType.Float);
            controller.AddParameter("IsAlert", AnimatorControllerParameterType.Bool);
            controller.AddParameter("IsHacked", AnimatorControllerParameterType.Bool);
            controller.AddParameter("Fire", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("Defeated", AnimatorControllerParameterType.Trigger);

            AnimatorStateMachine sm = controller.layers[0].stateMachine;
            AnimatorState patrol = sm.AddState("Patrol", new Vector3(260f, 120f, 0f));
            AnimatorState alert = sm.AddState("AlertCombat", new Vector3(540f, 120f, 0f));
            AnimatorState hacked = sm.AddState("HackedStun", new Vector3(390f, 260f, 0f));
            AnimatorState fire = sm.AddState("FireBurst", new Vector3(800f, 120f, 0f));
            AnimatorState defeated = sm.AddState("Defeated", new Vector3(800f, 260f, 0f));

            sm.defaultState = patrol;

            AddBoolTransition(patrol, alert, "IsAlert", true, 0.12f);
            AddBoolTransition(alert, patrol, "IsAlert", false, 0.20f);

            AnimatorStateTransition toHacked = sm.AddAnyStateTransition(hacked);
            toHacked.hasExitTime = false;
            toHacked.duration = 0.08f;
            toHacked.canTransitionToSelf = false;
            toHacked.AddCondition(AnimatorConditionMode.If, 0f, "IsHacked");

            AnimatorStateTransition hackedToAlert = hacked.AddTransition(alert);
            hackedToAlert.hasExitTime = false;
            hackedToAlert.duration = 0.12f;
            hackedToAlert.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsHacked");
            hackedToAlert.AddCondition(AnimatorConditionMode.If, 0f, "IsAlert");

            AnimatorStateTransition hackedToPatrol = hacked.AddTransition(patrol);
            hackedToPatrol.hasExitTime = false;
            hackedToPatrol.duration = 0.12f;
            hackedToPatrol.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsHacked");
            hackedToPatrol.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsAlert");

            AnimatorStateTransition toFire = alert.AddTransition(fire);
            toFire.hasExitTime = false;
            toFire.duration = 0.05f;
            toFire.AddCondition(AnimatorConditionMode.If, 0f, "Fire");

            AddExitTransition(fire, alert, 0.88f, 0.08f);
            AddAnyTriggerTransition(sm, defeated, "Defeated", 0.06f);

            EditorUtility.SetDirty(controller);
        }

        private static void RecreateController(string path, out AnimatorController controller)
        {
            AnimatorController existing = AssetDatabase.LoadAssetAtPath<AnimatorController>(path);
            if (existing != null)
            {
                AssetDatabase.DeleteAsset(path);
            }
            controller = AnimatorController.CreateAnimatorControllerAtPath(path);
        }

        private static void AddBoolTransition(AnimatorState from, AnimatorState to, string param, bool expected, float duration)
        {
            AnimatorStateTransition tr = from.AddTransition(to);
            tr.hasExitTime = false;
            tr.duration = duration;
            tr.AddCondition(expected ? AnimatorConditionMode.If : AnimatorConditionMode.IfNot, 0f, param);
        }

        private static void AddAnyTriggerTransition(AnimatorStateMachine sm, AnimatorState to, string triggerParam, float duration)
        {
            AnimatorStateTransition tr = sm.AddAnyStateTransition(to);
            tr.hasExitTime = false;
            tr.duration = duration;
            tr.canTransitionToSelf = false;
            tr.AddCondition(AnimatorConditionMode.If, 0f, triggerParam);
        }

        private static void AddExitTransition(AnimatorState from, AnimatorState to, float exitTime, float duration)
        {
            AnimatorStateTransition tr = from.AddTransition(to);
            tr.hasExitTime = true;
            tr.exitTime = exitTime;
            tr.duration = duration;
        }

        private static void EnsureFolder(string assetFolderPath)
        {
            if (AssetDatabase.IsValidFolder(assetFolderPath))
            {
                return;
            }
            string parent = Path.GetDirectoryName(assetFolderPath).Replace("\\", "/");
            string name = Path.GetFileName(assetFolderPath);
            if (!AssetDatabase.IsValidFolder(parent))
            {
                EnsureFolder(parent);
            }
            AssetDatabase.CreateFolder(parent, name);
        }
    }
}
#endif
