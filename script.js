// ====================================================================
// DOM References
// ====================================================================
const filterSelect = document.getElementById('filter-select');
const customTextInput = document.getElementById('custom-text');
const shutterSound = document.getElementById('shutter-sound');
const video = document.getElementById('camera-feed');
const startBtn = document.getElementById('start-btn');
const countdownDisplay = document.getElementById('countdown-display');
const flashEffect = document.getElementById('flash-effect');
const processingCanvas = document.getElementById('processing-canvas');
const ctx = processingCanvas.getContext('2d');
const flipCameraBtn = document.getElementById('flip-camera-btn');
const appEl = document.getElementById('app');
const frameCounter = document.getElementById('frame-counter');

const cameraView = document.getElementById('camera-view');
const reviewView = document.getElementById('review-view');
const resultView = document.getElementById('result-view');

const cameraStatus = document.getElementById('camera-status');
const cameraStatusText = document.getElementById('camera-status-text');
const retryCameraBtn = document.getElementById('retry-camera-btn');

const thumbnailGrid = document.getElementById('thumbnail-grid');
const layoutSelect = document.getElementById('layout-select');
const themeSwatches = document.getElementById('theme-swatches');
const createStripBtn = document.getElementById('create-strip-btn');

const resultImage = document.getElementById('result-image');
const downloadBtn = document.getElementById('download-btn');
const printBtn = document.getElementById('print-btn');
const editPhotosBtn = document.getElementById('edit-photos-btn');
const retakeBtn = document.getElementById('retake-btn');
const printImage = document.getElementById('print-image');

const sessionGalleryEl = document.getElementById('session-gallery');
const galleryRow = document.getElementById('gallery-row');

const toast = document.getElementById('toast');

// ====================================================================
// Config
// ====================================================================
const TOTAL_SHOTS = 4;
const COUNTDOWN_SECONDS = 3;
const SMILE_PAUSE_MS = 350;
const STRIP_PADDING = 20;
const STRIP_CAPTION_SPACE = 120;
const FRAME_THICKNESS = 10;
const MAX_GALLERY_ITEMS = 5;

const THEMES = {
    classic: { label: 'Classic', bg: '#f4efe4', text: '#121212', accent: '#ff3b30' },
    noir:    { label: 'Noir',    bg: '#121212', text: '#f4efe4', accent: '#ffb020' },
    blush:   { label: 'Blush',   bg: '#ffe4ec', text: '#7a1f3d', accent: '#ff6b8a' },
    mint:    { label: 'Mint',    bg: '#e3f5ec', text: '#1f4a37', accent: '#36b37e' }
};

// ====================================================================
// State
// ====================================================================
let stream = null;
let capturedPhotos = [null, null, null, null];
let isCapturing = false;
let audioPrimed = false;
let lastStripDataURL = null;
let currentLayout = 'strip';
let currentTheme = 'classic';
let currentFacingMode = 'user';
let sessionGallery = []; // { dataURL, timestamp }

// ====================================================================
// Toast (visible from any view, unlike the camera-only status panel)
// ====================================================================
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
}

// ====================================================================
// Camera lifecycle
// ====================================================================
async function initCamera() {
    setCameraStatus('Waking up the camera…', false);
    startBtn.disabled = true;

    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: currentFacingMode }
        });
        video.srcObject = stream;
        video.classList.toggle('mirrored', currentFacingMode === 'user');
        await video.play().catch(() => {});

        hideCameraStatus();
        startBtn.disabled = false;

        checkMultipleCameras();
    } catch (error) {
        console.error('Camera access failed:', error);
        setCameraStatus(getCameraErrorMessage(error), true);
    }
}

function getCameraErrorMessage(error) {
    if (error && error.name === 'NotAllowedError') {
        return 'Camera access was blocked. Allow camera permissions for this site and try again.';
    }
    if (error && error.name === 'NotFoundError') {
        return 'No camera was found on this device.';
    }
    if (error && error.name === 'NotReadableError') {
        return 'Your camera seems to be in use by another application.';
    }
    return 'Could not start the camera. Check your connection and try again.';
}

function setCameraStatus(message, showRetry) {
    cameraStatusText.textContent = message;
    cameraStatus.classList.remove('hidden');
    retryCameraBtn.classList.toggle('hidden', !showRetry);
}

function hideCameraStatus() {
    cameraStatus.classList.add('hidden');
}

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
}

async function checkMultipleCameras() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(d => d.kind === 'videoinput');
        flipCameraBtn.classList.toggle('hidden', videoInputs.length < 2);
    } catch (error) {
        flipCameraBtn.classList.add('hidden');
    }
}

async function flipCamera() {
    if (!stream) return;
    flipCameraBtn.disabled = true;
    const newFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';

    try {
        const newStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: newFacingMode }
        });
        stopCamera();
        stream = newStream;
        video.srcObject = stream;
        await video.play().catch(() => {});
        currentFacingMode = newFacingMode;
        video.classList.toggle('mirrored', currentFacingMode === 'user');
    } catch (error) {
        console.error('Could not switch camera:', error);
        showToast('Could not switch cameras on this device.');
    } finally {
        flipCameraBtn.disabled = false;
    }
}

retryCameraBtn.addEventListener('click', initCamera);
flipCameraBtn.addEventListener('click', flipCamera);
window.addEventListener('beforeunload', stopCamera);

// ====================================================================
// Live filter preview
// ====================================================================
filterSelect.addEventListener('change', () => {
    video.style.filter = filterSelect.value;
});

// ====================================================================
// Layout + theme controls (review view)
// ====================================================================
layoutSelect.addEventListener('change', () => {
    currentLayout = layoutSelect.value;
});

function renderThemeSwatches() {
    themeSwatches.innerHTML = '';
    Object.entries(THEMES).forEach(([id, theme]) => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'swatch' + (id === currentTheme ? ' selected' : '');
        swatch.style.background = theme.bg;
        swatch.style.boxShadow = `inset 0 0 0 1px ${theme.accent}`;
        swatch.setAttribute('aria-label', theme.label);
        swatch.dataset.theme = id;
        swatch.addEventListener('click', () => {
            currentTheme = id;
            document.querySelectorAll('.swatch').forEach(s => s.classList.remove('selected'));
            swatch.classList.add('selected');
        });
        themeSwatches.appendChild(swatch);
    });
}

// ====================================================================
// Audio
//
// Awaiting the unlock before the capture loop starts (rather than firing
// it and moving on) is what prevents the unlock's own pause() call from
// landing after, and cutting off, the first real shutter sound.
// ====================================================================

// Surfaces the most common real-world cause of "no sound": shutter.mp3
// isn't sitting next to index.html, or the filename/case doesn't match
// exactly. preload="auto" means this fires on page load, before the
// person has even tried to take a photo.
shutterSound.addEventListener('error', () => {
    console.error('Shutter sound failed to load:', shutterSound.error);
    showToast('Shutter sound didn\u2019t load \u2014 make sure shutter.mp3 sits in the same folder as index.html (filename is case-sensitive).');
});

function primeAudio() {
    if (audioPrimed || !shutterSound) return Promise.resolve();

    shutterSound.muted = true;
    const playPromise = shutterSound.play();

    if (!playPromise || !playPromise.then) {
        audioPrimed = true;
        return Promise.resolve();
    }

    return playPromise
        .then(() => {
            shutterSound.pause();
            shutterSound.currentTime = 0;
            shutterSound.muted = false;
            audioPrimed = true;
        })
        .catch(() => {
            shutterSound.muted = false;
        });
}

function playShutterSound() {
    if (!shutterSound) return;
    try {
        shutterSound.pause();
        shutterSound.currentTime = 0;
        const playPromise = shutterSound.play();
        if (playPromise && playPromise.catch) {
            playPromise.catch(err => console.warn('Shutter sound could not play:', err));
        }
    } catch (err) {
        console.warn('Shutter sound error:', err);
    }
}

// ====================================================================
// Capture sequence (camera view)
//
// Every async path below -- the main 4-shot run and a single-slot retake
// -- is wrapped in try/catch/finally, so the UI always returns to a
// usable state even if something throws partway through.
// ====================================================================
startBtn.addEventListener('click', async () => {
    if (isCapturing) return;

    isCapturing = true;
    setControlsDisabled(true);
    appEl.classList.add('is-capturing');
    capturedPhotos = [null, null, null, null];

    try {
        await primeAudio();

        for (let i = 0; i < TOTAL_SHOTS; i++) {
            startBtn.textContent = `Shot ${i + 1} of ${TOTAL_SHOTS}`;
            await runCountdown(COUNTDOWN_SECONDS);
            captureSlot(i);
        }

        showReview();

    } catch (error) {
        console.error('Shutterstrip session failed:', error);
        showToast('Something went wrong. Please try again.');
    } finally {
        countdownDisplay.textContent = '';
        startBtn.textContent = 'Take 4 Photos';
        setControlsDisabled(false);
        appEl.classList.remove('is-capturing');
        isCapturing = false;
    }
});

function setControlsDisabled(disabled) {
    startBtn.disabled = disabled;
    filterSelect.disabled = disabled;
    customTextInput.disabled = disabled;
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function runCountdown(seconds) {
    return new Promise(resolve => {
        let counter = seconds;
        countdownDisplay.textContent = counter;

        const interval = setInterval(() => {
            counter--;
            if (counter > 0) {
                countdownDisplay.textContent = counter;
            } else {
                clearInterval(interval);
                countdownDisplay.textContent = 'Smile!';
                setTimeout(() => {
                    countdownDisplay.textContent = '';
                    resolve();
                }, SMILE_PAUSE_MS);
            }
        }, 1000);
    });
}

function captureSlot(index) {
    playShutterSound();

    flashEffect.classList.add('flash-animation');
    setTimeout(() => flashEffect.classList.remove('flash-animation'), 400);

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    processingCanvas.width = width;
    processingCanvas.height = height;

    ctx.save();
    ctx.filter = filterSelect.value;
    // Only mirror for the front ("selfie") camera -- a mirrored back-camera
    // photo would look backwards.
    if (currentFacingMode === 'user') {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = width;
    frameCanvas.height = height;
    frameCanvas.getContext('2d').drawImage(processingCanvas, 0, 0);

    capturedPhotos[index] = frameCanvas;
}

// ====================================================================
// Review view: delete / retake individual shots
// ====================================================================
function showReview() {
    cameraView.classList.remove('active');
    resultView.classList.remove('active');
    reviewView.classList.add('active');
    renderThumbnails();
}

function renderThumbnails() {
    thumbnailGrid.innerHTML = '';

    capturedPhotos.forEach((canvas, index) => {
        const slot = document.createElement('div');

        if (canvas) {
            slot.className = 'thumb-slot filled';
            slot.appendChild(canvas);

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.className = 'thumb-delete';
            deleteBtn.setAttribute('aria-label', `Remove shot ${index + 1}`);
            deleteBtn.textContent = '✕';
            deleteBtn.addEventListener('click', () => {
                capturedPhotos[index] = null;
                renderThumbnails();
            });
            slot.appendChild(deleteBtn);
        } else {
            slot.className = 'thumb-slot empty';
            const retakeSlotBtn = document.createElement('button');
            retakeSlotBtn.type = 'button';
            retakeSlotBtn.className = 'thumb-retake';
            retakeSlotBtn.textContent = `Retake shot ${index + 1}`;
            retakeSlotBtn.addEventListener('click', () => retakeSlot(index));
            slot.appendChild(retakeSlotBtn);
        }

        thumbnailGrid.appendChild(slot);
    });

    updateCreateStripAvailability();
}

function updateCreateStripAvailability() {
    createStripBtn.disabled = capturedPhotos.some(p => p === null);
}

async function retakeSlot(index) {
    reviewView.classList.remove('active');
    cameraView.classList.add('active');
    startBtn.classList.add('hidden');
    setControlsDisabled(true);
    appEl.classList.add('is-capturing');

    try {
        await primeAudio();
        await runCountdown(COUNTDOWN_SECONDS);
        captureSlot(index);
    } catch (error) {
        console.error('Retake failed:', error);
        showToast('Could not retake that shot. Please try again.');
    } finally {
        countdownDisplay.textContent = '';
        startBtn.classList.remove('hidden');
        setControlsDisabled(false);
        appEl.classList.remove('is-capturing');
        cameraView.classList.remove('active');
        reviewView.classList.add('active');
        renderThumbnails();
    }
}

createStripBtn.addEventListener('click', () => {
    if (capturedPhotos.some(p => p === null)) return;
    try {
        const stripDataURL = stitchPhotos();
        showResult(stripDataURL);
    } catch (error) {
        console.error('Could not build the strip:', error);
        showToast('Something went wrong creating your strip. Please try again.');
    }
});

// ====================================================================
// Stitching: layouts + themes + caption + date stamp
// ====================================================================
function stitchPhotos() {
    if (capturedPhotos.some(p => p === null)) {
        throw new Error('All four shots are needed before creating a strip.');
    }

    const theme = THEMES[currentTheme];
    const imgWidth = capturedPhotos[0].width;
    const imgHeight = capturedPhotos[0].height;
    const captionText = (customTextInput.value.trim() || 'SHUTTERSTRIP').toUpperCase();
    const dateText = formatDate(new Date());

    return currentLayout === 'grid'
        ? renderGridStrip(theme, imgWidth, imgHeight, captionText, dateText)
        : renderClassicStrip(theme, imgWidth, imgHeight, captionText, dateText);
}

function formatDate(date) {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function renderClassicStrip(theme, imgWidth, imgHeight, captionText, dateText) {
    const count = capturedPhotos.length;
    const innerWidth = imgWidth + STRIP_PADDING * 2;
    const innerHeight = imgHeight * count + STRIP_PADDING * (count + 1) + STRIP_CAPTION_SPACE;

    processingCanvas.width = innerWidth + FRAME_THICKNESS * 2;
    processingCanvas.height = innerHeight + FRAME_THICKNESS * 2;

    paintFrameAndPaper(theme, innerWidth, innerHeight);

    capturedPhotos.forEach((canvas, index) => {
        const x = FRAME_THICKNESS + STRIP_PADDING;
        const y = FRAME_THICKNESS + STRIP_PADDING + index * (imgHeight + STRIP_PADDING);
        ctx.drawImage(canvas, x, y, imgWidth, imgHeight);
    });

    const captionAreaTop = FRAME_THICKNESS + innerHeight - STRIP_CAPTION_SPACE;
    drawCaption(theme, captionText, dateText, processingCanvas.width / 2, captionAreaTop);

    return processingCanvas.toDataURL('image/png');
}

function renderGridStrip(theme, imgWidth, imgHeight, captionText, dateText) {
    const innerWidth = imgWidth * 2 + STRIP_PADDING * 3;
    const innerHeight = imgHeight * 2 + STRIP_PADDING * 3 + STRIP_CAPTION_SPACE;

    processingCanvas.width = innerWidth + FRAME_THICKNESS * 2;
    processingCanvas.height = innerHeight + FRAME_THICKNESS * 2;

    paintFrameAndPaper(theme, innerWidth, innerHeight);

    const positions = [[0, 0], [1, 0], [0, 1], [1, 1]]; // col, row
    capturedPhotos.forEach((canvas, index) => {
        const [col, row] = positions[index];
        const x = FRAME_THICKNESS + STRIP_PADDING + col * (imgWidth + STRIP_PADDING);
        const y = FRAME_THICKNESS + STRIP_PADDING + row * (imgHeight + STRIP_PADDING);
        ctx.drawImage(canvas, x, y, imgWidth, imgHeight);
    });

    const captionAreaTop = FRAME_THICKNESS + innerHeight - STRIP_CAPTION_SPACE;
    drawCaption(theme, captionText, dateText, processingCanvas.width / 2, captionAreaTop);

    return processingCanvas.toDataURL('image/png');
}

function paintFrameAndPaper(theme, innerWidth, innerHeight) {
    // Outer accent frame, like a colored mat board around a print.
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, processingCanvas.width, processingCanvas.height);

    // Inner "paper".
    ctx.fillStyle = theme.bg;
    ctx.fillRect(FRAME_THICKNESS, FRAME_THICKNESS, innerWidth, innerHeight);
}

function drawCaption(theme, captionText, dateText, centerX, captionAreaTop) {
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(captionText, centerX, captionAreaTop + 46);

    ctx.font = '15px monospace';
    ctx.globalAlpha = 0.7;
    ctx.fillText(dateText, centerX, captionAreaTop + 74);
    ctx.globalAlpha = 1;
}

// ====================================================================
// Result view
// ====================================================================
function showResult(dataURL, addToGallery = true) {
    lastStripDataURL = dataURL;
    resultImage.src = dataURL;
    cameraView.classList.remove('active');
    reviewView.classList.remove('active');
    resultView.classList.add('active');

    if (addToGallery) {
        sessionGallery.unshift({ dataURL, timestamp: Date.now() });
        if (sessionGallery.length > MAX_GALLERY_ITEMS) sessionGallery.pop();
        renderGallery();
    }
}

editPhotosBtn.addEventListener('click', () => {
    resultView.classList.remove('active');
    reviewView.classList.add('active');
    renderThumbnails();
});

retakeBtn.addEventListener('click', () => {
    capturedPhotos = [null, null, null, null];
    lastStripDataURL = null;
    resultImage.src = '';
    resultView.classList.remove('active');
    reviewView.classList.remove('active');
    cameraView.classList.add('active');
});

downloadBtn.addEventListener('click', () => {
    if (!lastStripDataURL) return;
    const link = document.createElement('a');
    link.href = lastStripDataURL;
    link.download = `shutterstrip-${Date.now()}.png`;
    link.click();
});

printBtn.addEventListener('click', () => {
    if (!lastStripDataURL) return;
    printImage.src = lastStripDataURL;
    window.print();
});

// ====================================================================
// Session gallery (in-memory, current browser session only)
// ====================================================================
function renderGallery() {
    galleryRow.innerHTML = '';

    sessionGallery.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gallery-thumb';
        btn.setAttribute('aria-label', 'Open this photo strip');

        const img = document.createElement('img');
        img.src = item.dataURL;
        img.alt = '';
        btn.appendChild(img);

        btn.addEventListener('click', () => showResult(item.dataURL, false));
        galleryRow.appendChild(btn);
    });

    sessionGalleryEl.classList.toggle('hidden', sessionGallery.length === 0);
    frameCounter.textContent = `No. ${String(sessionGallery.length).padStart(3, '0')}`;
}

// ====================================================================
// Init
// ====================================================================
renderThemeSwatches();
initCamera();
