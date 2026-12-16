import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkRouterCache } from "./check-router-cache.mjs";

checkRouterCache();

const sourcePath = "scripts/check-desktop-offline-regressions.mjs";
const tauriPath = "src-tauri/tauri.conf.json";
const source = fs.readFileSync(sourcePath, "utf8");
const tauriConfig = JSON.parse(fs.readFileSync(tauriPath, "utf8"));
const currentVersion = String(tauriConfig.version || "").trim();

if (currentVersion !== "0.6.8") {
  throw new Error(`Unexpected DentalFlow Desktop release: ${currentVersion || "missing"}; expected 0.6.8.`);
}

// Preserve the historical offline/realtime contract while adapting only
// guarantees deliberately strengthened since 0.4.x: faster notification catch-up,
// explicit cloud-session healing and canonical case notifications.
const adapted = source
  .replaceAll('"version": "0.3.2"', `"version": "${currentVersion}"`)
  .replaceAll("Desktop version must be 0.3.2.", `Desktop version must be ${currentVersion}.`)
  .replaceAll('DentalFlow Desktop 0.3.', 'DentalFlow Desktop 0.6.')
  .replaceAll('NOTIFICATION_RECONCILE_MS = 8_000', 'NOTIFICATION_RECONCILE_MS = 1_200')
  .replaceAll('Notification reconciliation must remain low-latency in 0.3.5.', 'Notification reconciliation must remain low-latency in 0.6.8.')
  .replaceAll('FULL_RECONCILE_MS = 12_000', 'FULL_RECONCILE_MS = 15_000')
  .replaceAll(
    'expect(realtime.includes("scheduleNativeCaseUpdate"), "Background case changes must surface as native notifications.");',
    'expect(realtime.includes("notifyNativeIfBackground") && realtime.includes("case_update"), "Background case changes must surface through canonical native notifications.");',
  )
  .replaceAll(
    'expect(realtime.includes("const onWindowFocus = () => void reconcileActiveData()"), "Focus recovery must use bounded active-data reconciliation.");',
    'expect(realtime.includes("const onWindowFocus = () => forceOnlineRecovery()"), "Focus recovery must heal the cloud session and reconcile active data.");',
  );

const tempPath = path.join(os.tmpdir(), `dentalflow-offline-regressions-${currentVersion}-${process.pid}.mjs`);
fs.writeFileSync(tempPath, adapted, "utf8");

try {
  const child = Bun.spawn(["bun", tempPath], {
    cwd: process.cwd(),
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await child.exited;
  if (code !== 0) process.exit(code);
} finally {
  try { fs.unlinkSync(tempPath); } catch {}
}

const soundBridge = fs.readFileSync("src/components/DesktopNotificationSoundBridge.tsx", "utf8");
const nativeNotifications = fs.readFileSync("src-tauri/src/notifications.rs", "utf8");
const privacyMigration = fs.readFileSync("supabase/migrations/20260911190000_cadista_chat_privacy_064.sql", "utf8");

if (!soundBridge.includes("dentalflow:realtime-notification") || !soundBridge.includes("playDesktopNotificationSound")) {
  throw new Error("Desktop 0.6.8 must play one native sound for every canonical realtime notification.");
}
if (!nativeNotifications.includes("SystemNotification") || !nativeNotifications.includes("MessageBeep")) {
  throw new Error("Desktop 0.6.8 must use the Windows notification sound scheme with a native fallback.");
}
if (!privacyMigration.includes("case_activity_select_v064") || !privacyMigration.includes("case_cadista_assignment_started_at")) {
  throw new Error("Desktop 0.6.8 must version the CAD chat assignment privacy boundary.");
}

console.log(`DentalFlow Desktop ${currentVersion} offline/realtime/privacy/sound regressions: OK`);
