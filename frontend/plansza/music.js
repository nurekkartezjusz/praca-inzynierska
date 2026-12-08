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

document.addEventListener('DOMContentLoaded', function() {
    var panel = document.getElementById('music-player');
    var menuButton = document.getElementById('music-toggle');
    var panelButton = document.getElementById('music-panel-toggle');
    var playButton = document.getElementById('music-play-toggle');
    var muteButton = document.getElementById('music-mute-toggle');
    var status = document.getElementById('music-player-status');
    if (!panel || !menuButton || !panelButton || !playButton || !muteButton || !status) return;

    panelButton.addEventListener('click', function() {
        cancelAutoHide();
        setPanelOpen(panel.hidden);
        if (!panel.hidden) loadYouTubePlayer();
    });

    menuButton.addEventListener('click', togglePlayback);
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

    muteButton.addEventListener('click', function() {
        musicMuted = !musicMuted;
        setBoardSoundMuted(musicMuted);
        if (musicPlayerReady) {
            if (musicMuted) musicPlayer.mute();
            else musicPlayer.unMute();
        }
        updateMuteButton();
    });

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
        panelButton.setAttribute('aria-expanded', String(isOpen));
    }

    function updateMusicButton(isPlaying) {
        var label = isPlaying ? 'Pauza' : 'Odtwórz';
        menuButton.setAttribute('aria-pressed', String(isPlaying));
        menuButton.setAttribute('aria-label', label);
        menuButton.title = label;
    }

    function cancelAutoHide() {
        musicAutoHideAllowed = false;
        musicAutoHideOnPlaying = false;
        if (musicAutoHideTimer !== null) {
            clearTimeout(musicAutoHideTimer);
            musicAutoHideTimer = null;
        }
    }

    function updateMuteButton() {
        var label = musicMuted ? 'Włącz dźwięk' : 'Wycisz dźwięk';
        muteButton.setAttribute('aria-pressed', String(musicMuted));
        muteButton.setAttribute('aria-label', label);
        muteButton.title = label;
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
