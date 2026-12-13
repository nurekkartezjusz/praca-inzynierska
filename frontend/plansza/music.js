var musicPlayer = null;
var musicApiLoading = false;
var musicApiLoadFailed = false;
var musicPlayerReady = false;
var musicGameStarted = false;
var musicAutoPlayPending = false;
var musicAutoHideAllowed = false;
var musicAutoHideOnPlaying = false;
var musicAutoHideTimer = null;
var musicMuted = false;
var musicVolume = 100;
var gameSoundVolume = 100;

document.addEventListener('DOMContentLoaded', function() {
    var panel = document.getElementById('music-player');
    var menuButton = document.getElementById('music-toggle');
    var panelButton = document.getElementById('music-panel-toggle');
    var playButton = document.getElementById('music-play-toggle');
    var musicVolumeSlider = document.getElementById('music-volume');
    var musicVolumeOutput = document.getElementById('music-volume-value');
    var gameVolumeSlider = document.getElementById('game-sound-volume');
    var gameVolumeOutput = document.getElementById('game-sound-volume-value');
    var status = document.getElementById('music-player-status');
    if (!panel || !playButton || !status) return;

    try {
        var savedVolume = window.localStorage.getItem('boardSoundVolume');
        var savedGameVolume = window.localStorage.getItem('gameSoundVolume');
        if (savedVolume !== null) {
            musicVolume = Math.max(0, Math.min(100, parseInt(savedVolume, 10) || 0));
        }
        if (savedGameVolume !== null) {
            gameSoundVolume = Math.max(0, Math.min(100, parseInt(savedGameVolume, 10) || 0));
        }
    } catch (error) {
        // Storage is optional (for example in private browsing).
    }
    musicMuted = musicVolume === 0;
    setBoardSoundMuted(gameSoundVolume === 0);
    setBoardSoundVolume(gameSoundVolume);
    updateVolumeControls();

    if (musicVolumeSlider) {
        musicVolumeSlider.addEventListener('input', function() {
            musicVolume = Math.max(0, Math.min(100, parseInt(musicVolumeSlider.value, 10) || 0));
            musicMuted = musicVolume === 0;
            updateVolumeControls();
            if (musicPlayerReady) {
                if (musicMuted) musicPlayer.mute();
                else {
                    musicPlayer.unMute();
                    musicPlayer.setVolume(musicVolume);
                }
            }
            try {
                window.localStorage.setItem('boardSoundVolume', String(musicVolume));
            } catch (error) {
                // Storage is optional.
            }
        });
    }

    if (gameVolumeSlider) {
        gameVolumeSlider.addEventListener('input', function() {
            gameSoundVolume = Math.max(0, Math.min(100, parseInt(gameVolumeSlider.value, 10) || 0));
            setBoardSoundMuted(gameSoundVolume === 0);
            setBoardSoundVolume(gameSoundVolume);
            updateVolumeControls();
            try {
                window.localStorage.setItem('gameSoundVolume', String(gameSoundVolume));
            } catch (error) {
                // Storage is optional.
            }
        });
    }

    if (panelButton) {
        panelButton.addEventListener('click', function() {
            cancelAutoHide();
            setPanelOpen(panel.hidden);
            if (!panel.hidden) loadYouTubePlayer();
        });
    }

    if (menuButton) menuButton.addEventListener('click', togglePlayback);
    playButton.addEventListener('click', togglePlayback);

    function togglePlayback() {
        cancelAutoHide();
        if (musicApiLoadFailed) {
            setPanelOpen(true);
            return;
        }
        if (!musicPlayerReady) {
            musicAutoPlayPending = !musicAutoPlayPending;
            updateMusicButton(musicAutoPlayPending);
            if (musicAutoPlayPending) loadYouTubePlayer();
            return;
        }
        musicAutoPlayPending = false;
        var state = musicPlayer.getPlayerState();
        if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING) {
            musicPlayer.pauseVideo();
        } else {
            musicPlayer.playVideo();
        }
    }

    window.startBoardMusic = function() {
        if (musicGameStarted) return;
        musicGameStarted = true;

        if (musicPlayerReady) {
            var state = musicPlayer.getPlayerState();
            if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.PAUSED ||
                state === YT.PlayerState.BUFFERING) return;
        }

        musicAutoPlayPending = true;
        musicAutoHideAllowed = true;
        
        if (musicPlayerReady) startPendingPlayback();
        else loadYouTubePlayer();
    };

    function setPanelOpen(isOpen) {
        panel.hidden = !isOpen;
        if (panelButton) panelButton.setAttribute('aria-expanded', String(isOpen));
    }

    function updateMusicButton(isPlaying) {
        var label = isPlaying ? 'Pauza' : 'Odtwórz';
        if (menuButton) {
            menuButton.setAttribute('aria-pressed', String(isPlaying));
            menuButton.setAttribute('aria-label', label);
            menuButton.title = label;
        }
    }

    function cancelAutoHide() {
        musicAutoHideAllowed = false;
        musicAutoHideOnPlaying = false;
        if (musicAutoHideTimer !== null) {
            clearTimeout(musicAutoHideTimer);
            musicAutoHideTimer = null;
        }
    }

    function updateVolumeControls() {
        if (musicVolumeSlider) musicVolumeSlider.value = String(musicVolume);
        if (musicVolumeOutput) musicVolumeOutput.textContent = musicVolume + '%';
        if (gameVolumeSlider) gameVolumeSlider.value = String(gameSoundVolume);
        if (gameVolumeOutput) gameVolumeOutput.textContent = gameSoundVolume + '%';
    }

    function startPendingPlayback() {
        if (!musicAutoPlayPending) return;
        musicAutoPlayPending = false;
        musicAutoHideOnPlaying = musicAutoHideAllowed;
        musicPlayer.playVideo();
    }

    function loadYouTubePlayer() {
        if (musicPlayer || musicApiLoading || musicApiLoadFailed) return;
        musicApiLoading = true;
        playButton.disabled = true;
        playButton.textContent = 'Ładowanie odtwarzacza...';
        status.textContent = '';

        window.onYouTubeIframeAPIReady = function() {
            musicApiLoading = false;
            musicPlayer = new YT.Player('music-player-frame', {
                width: '234',
                height: '200',
                playerVars: {
                    listType: 'playlist',
                    list: 'PLdsGes2mFh92eHpOZVJQgoubb6rF0CcvU',
                    controls: 1,
                    playsinline: 1
                },
                events: {
                    onReady: function() {
                        musicPlayerReady = true;
                        if (musicMuted) musicPlayer.mute();
                        else musicPlayer.unMute();
                        musicPlayer.setVolume(musicVolume);
                        playButton.disabled = false;
                        playButton.textContent = 'Odtwórz muzykę';
                        status.textContent = 'Kliknij, aby rozpocząć odtwarzanie.';
                        startPendingPlayback();
                    },
                    onStateChange: updatePlaybackControls,
                    onAutoplayBlocked: function() {
                        cancelAutoHide();
                        setPanelOpen(true);
                        updateMusicButton(false);
                        playButton.disabled = false;
                        playButton.textContent = 'Odtwórz muzykę';
                        status.textContent = 'Przeglądarka zablokowała automatyczne odtwarzanie. Kliknij, aby włączyć muzykę.';
                    },
                    onError: function(event) {
                        cancelAutoHide();
                        setPanelOpen(true);
                        updateMusicButton(false);
                        playButton.disabled = true;
                        playButton.textContent = 'Odtwarzanie niedostępne';
                        status.textContent = 'YouTube zgłosił błąd odtwarzacza (' + event.data + ').';
                    }
                }
            });
        };

        var script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = function() {
            musicApiLoading = false;
            musicApiLoadFailed = true;
            musicAutoPlayPending = false;
            setPanelOpen(true);
            updateMusicButton(false);
            playButton.disabled = true;
            playButton.textContent = 'Odtwarzacz niedostępny';
            status.textContent = 'Nie udało się załadować YouTube. Sprawdź połączenie lub ustawienia blokowania treści.';
        };
        document.head.appendChild(script);
    }

    function updatePlaybackControls(event) {
        var state = event.data;
        if (state === YT.PlayerState.PLAYING) {
            updateMusicButton(true);
            playButton.disabled = false;
            playButton.textContent = 'Pauza';
            status.textContent = 'Muzyka jest odtwarzana.';
            if (musicAutoHideOnPlaying) {
                musicAutoHideOnPlaying = false;
                musicAutoHideTimer = setTimeout(function() {
                    musicAutoHideTimer = null;
                    setPanelOpen(false);
                }, 1000);
            }
        } else if (state === YT.PlayerState.PAUSED) {
            cancelAutoHide();
            updateMusicButton(false);
            playButton.disabled = false;
            playButton.textContent = 'Odtwórz';
            status.textContent = 'Muzyka jest wstrzymana.';
        } else if (state === YT.PlayerState.ENDED) {
            cancelAutoHide();
            updateMusicButton(false);
            playButton.disabled = false;
            playButton.textContent = 'Odtwórz ponownie';
            status.textContent = 'Odtwarzanie playlisty zakończone.';
        } else if (state === YT.PlayerState.BUFFERING) {
            updateMusicButton(true);
            playButton.disabled = true;
            playButton.textContent = 'Ładowanie muzyki...';
            status.textContent = '';
        } else if (state === YT.PlayerState.CUED) {
            updateMusicButton(false);
            playButton.disabled = false;
            playButton.textContent = 'Odtwórz muzykę';
            status.textContent = 'Kliknij, aby rozpocząć odtwarzanie.';
        }
    }
});
