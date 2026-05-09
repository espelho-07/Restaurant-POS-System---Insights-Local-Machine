let audioContext: AudioContext | null = null;
let lastPlayedAt = 0;

export function playNotificationSound(kind: "info" | "success" | "warning" = "info") {
    const now = Date.now();
    if (now - lastPlayedAt < 900) return;
    lastPlayedAt = now;

    try {
        const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextCtor) return;

        audioContext = audioContext || new AudioContextCtor();
        const context = audioContext;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const startAt = context.currentTime;

        const frequencies = kind === "success" ? [880, 1175] : kind === "warning" ? [660, 520] : [720, 920];
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequencies[0], startAt);
        oscillator.frequency.exponentialRampToValueAtTime(frequencies[1], startAt + 0.12);
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);

        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + 0.3);
    } catch {
        // Some browsers block audio until the first user interaction.
    }
}
