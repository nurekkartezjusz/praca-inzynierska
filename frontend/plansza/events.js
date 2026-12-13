var buttonAudioContext = null;
var buttonAudioUnavailable = false;
var boardSoundMuted = false;
var boardSoundVolume = 1;

function setBoardSoundMuted(muted) {
    boardSoundMuted = muted;
}

function setBoardSoundVolume(volume) {
    boardSoundVolume = Math.max(0, Math.min(100, Number(volume) || 0)) / 100;
}

document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && typeof target.closest === 'function' ? target.closest('button') : null;
    if (!button || button.matches(':disabled') || buttonAudioUnavailable ||
        boardSoundMuted) return;

    if (!buttonAudioContext) {
        var AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
            buttonAudioUnavailable = true;
            console.warn('Dźwięki przycisków nie są obsługiwane przez tę przeglądarkę.');
            return;
        }
        try {
            buttonAudioContext = new AudioContextClass();
        } catch (error) {
            buttonAudioUnavailable = true;
            console.error('Nie udało się uruchomić dźwięków przycisków:', error);
            return;
        }
    }

    if (buttonAudioContext.state === 'suspended') {
        buttonAudioContext.resume().then(playButtonClick).catch(function (error) {
            console.error('Nie udało się wznowić dźwięków przycisków:', error);
        });
    } else {
        playButtonClick();
    }
}, true);

function playButtonClick() {
    if (boardSoundMuted) return;
    var now = buttonAudioContext.currentTime;
    var oscillator = buttonAudioContext.createOscillator();
    var gain = buttonAudioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(650, now);
    oscillator.frequency.exponentialRampToValueAtTime(400, now + 0.04);
    gain.gain.setValueAtTime(0.0001, now);
    var peakGain = Math.max(0.0001, 0.05 * boardSoundVolume);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    oscillator.connect(gain);
    gain.connect(buttonAudioContext.destination);
    oscillator.onended = function () {
        oscillator.disconnect();
        gain.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(now + 0.05);
}

// Obsługa kliknięć oznaczonych data-action (zamiast inline onclick, który blokuje CSP).
document.addEventListener('click', function (event) {
    var element = event.target.closest('[data-action]');
    if (!element) return;

    var action = element.dataset.action;
    var arg = element.dataset.arg;

    if (action === 'navigate') {
        window.location.href = arg;
    } else if (action === 'reload') {
        window.location.reload();
    } else if (typeof window[action] === 'function') {
        if (arg === undefined) {
            window[action]();
        } else {
            window[action](arg);
        }
    }
});
