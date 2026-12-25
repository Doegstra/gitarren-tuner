// Hält den Bildschirm an, solange gestimmt wird. Sonst geht er aus und das Mikrofon stoppt.

let wanted = false;
let lock = null;

export async function keepAwake(on) {
  if (on === wanted) return;
  wanted = on;
  if (!on) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  try {
    const granted = await navigator.wakeLock?.request('screen');
    if (wanted && !lock) lock = granted ?? null;
    else granted?.release().catch(() => {});
  } catch {
    // Zum Beispiel im Energiesparmodus. Dann gilt die normale Bildschirmzeit.
  }
}
