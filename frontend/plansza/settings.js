document.addEventListener('DOMContentLoaded', function() {
    var overlay = document.getElementById('settings-overlay');
    var openButton = document.getElementById('settings-toggle');
    var closeButton = document.getElementById('settings-close');
    var boardMap = document.querySelector('.board-map');
    var imagesToggle = document.getElementById('board-images-toggle');
    var labelsToggle = document.getElementById('board-labels-toggle');
    if (!overlay || !openButton || !closeButton || !boardMap || !imagesToggle || !labelsToggle) return;

    function setOpen(isOpen) {
        overlay.hidden = !isOpen;
        openButton.setAttribute('aria-expanded', String(isOpen));
        if (isOpen) closeButton.focus();
        else openButton.focus();
    }

    openButton.addEventListener('click', function() {
        setOpen(true);
    });
    closeButton.addEventListener('click', function() {
        setOpen(false);
    });
    overlay.addEventListener('click', function(event) {
        if (event.target === overlay) setOpen(false);
    });
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape' && !overlay.hidden) setOpen(false);
    });

    imagesToggle.addEventListener('change', function() {
        boardMap.classList.toggle('room-backgrounds-visible', imagesToggle.checked);
    });
    labelsToggle.addEventListener('change', function() {
        boardMap.classList.toggle('board-labels-hidden', !labelsToggle.checked);
    });
});
