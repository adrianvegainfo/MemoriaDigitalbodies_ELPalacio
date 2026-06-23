(function () {
  function prepareArchiveEntrance() {
    var loader = document.querySelector("[data-archive-loader]");
    var hero = document.querySelector(".home-hero");
    var video = document.querySelector("[data-hero-video]");
    if (!hero || !video) {
      if (loader) loader.hidden = true;
      return;
    }

    var shouldShowLoader = true;

    if (shouldShowLoader) document.body.classList.add("is-archive-loading");

    function runLoaderTypewriter(onComplete) {
      var output = document.querySelector("[data-loader-typewriter]");
      var status = document.querySelector("[data-loader-status]");
      var cancelled = false;
      var sequence = [
        { text: "DETECTING_BODY...", status: "MEMORY_BUFFER / PARTIAL", rewindAt: 11, rewind: 3, hold: 180 },
        { text: "SIGNAL_UNSTABLE", status: "ERROR_024 / RETRYING", rewindAt: 13, rewind: 7, hold: 360 },
        { text: "ARCHIVE_READY", status: "BODY / SIGNAL / ARCHIVE", hold: 520, ready: true }
      ];

      if (!output || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        onComplete();
        return function () {};
      }

      function later(callback, delay) {
        window.setTimeout(function () {
          if (!cancelled) callback();
        }, delay);
      }

      function erase(done) {
        if (!output.textContent.length) {
          later(done, 110);
          return;
        }
        output.textContent = output.textContent.slice(0, -1);
        later(function () { erase(done); }, 12 + Math.random() * 18);
      }

      function typeStep(step, index, glitched, done) {
        if (index >= step.text.length) {
          later(done, step.hold);
          return;
        }

        output.textContent += step.text.charAt(index);
        var nextIndex = index + 1;
        if (!glitched && step.rewindAt === nextIndex) {
          later(function () {
            output.textContent = output.textContent.slice(0, -step.rewind);
            if (status) status.textContent = "INPUT_STALLED / BACKSPACE";
            later(function () {
              if (status) status.textContent = step.status;
              typeStep(step, nextIndex - step.rewind, true, done);
            }, 210 + Math.random() * 240);
          }, 230 + Math.random() * 280);
          return;
        }

        var delay = Math.random() < .06 ? 120 + Math.random() * 180 : 28 + Math.random() * 46;
        later(function () { typeStep(step, nextIndex, glitched, done); }, delay);
      }

      function play(index) {
        var step = sequence[index];
        output.classList.toggle("is-ready", Boolean(step.ready));
        if (status) status.textContent = step.status;
        typeStep(step, 0, false, function () {
          if (step.ready) {
            onComplete();
            return;
          }
          erase(function () { play(index + 1); });
        });
      }

      later(function () { play(0); }, 360);
      return function () { cancelled = true; };
    }

    var youtubeId = video.dataset.youtubeId;
    var iframe = video.querySelector("iframe");
    if (youtubeId && iframe) {
      iframe.src = "https://www.youtube-nocookie.com/embed/" + youtubeId +
        "?autoplay=1&mute=1&loop=1&playlist=" + youtubeId +
        "&playsinline=1&controls=0&rel=0&enablejsapi=1";
    }

    function postVideo(command, args) {
      if (!iframe || !iframe.contentWindow) return;
      iframe.contentWindow.postMessage(JSON.stringify({
        event: "command",
        func: command,
        args: args || []
      }), "*");
    }

    var soundButton = document.querySelector("[data-video-sound]");
    var volume = document.querySelector("[data-video-volume]");
    if (soundButton) {
      soundButton.addEventListener("click", function () {
        var willEnable = soundButton.getAttribute("aria-pressed") !== "true";
        soundButton.setAttribute("aria-pressed", String(willEnable));
        soundButton.textContent = willEnable ? "SOUND_ON" : "SOUND_OFF";
        postVideo(willEnable ? "unMute" : "mute");
        if (willEnable && volume) postVideo("setVolume", [Number(volume.value)]);
      });
    }
    if (volume) {
      volume.addEventListener("input", function () {
        postVideo("setVolume", [Number(volume.value)]);
      });
    }

    var cancelLoaderAnimation = function () {};
    var entranceFinished = false;

    function revealHero() {
      if (entranceFinished) return;
      entranceFinished = true;
      cancelLoaderAnimation();
      if (loader && !loader.classList.contains("is-complete")) {
        loader.classList.add("is-complete");
      }
      document.body.classList.remove("is-archive-loading");
      window.setTimeout(function () {
        hero.classList.add("is-video-visible");
        hero.classList.add("is-intro-glitch");
        postVideo("playVideo");
        window.setTimeout(function () { hero.classList.remove("is-intro-glitch"); }, 1100);
      }, 250);
    }

    if (loader && shouldShowLoader) {
      loader.addEventListener("click", revealHero);
      loader.querySelector("[data-loader-skip]").addEventListener("click", revealHero);
      cancelLoaderAnimation = runLoaderTypewriter(revealHero);
    } else {
      window.setTimeout(revealHero, 250);
    }
  }

  function applyPhotoSelectionPreview() {
    var match = window.location.pathname.match(/tema-(\d{2})\.html$/);
    var grid = document.querySelector(".gallery-grid");
    if (!match || !grid) return Promise.resolve();
    try {
      var state = JSON.parse(localStorage.getItem("digital-bodies-photo-selection-v2"));
      var selection = state && state[match[1]];
      if (!selection || !Array.isArray(selection.selected)) return Promise.resolve();
      grid.innerHTML = "";
      return loadTemporaryUploads(selection.selected).then(function (uploads) {
        selection.selected.forEach(function (id) {
        var upload = uploads[id];
        if (id.indexOf("upload:") === 0 && !upload) return;
        var filename = upload ? upload.file.replace(/\.[^.]+$/, "") : id.split("/").pop().replace(/\.[^.]+$/, "");
        var src = upload ? upload.src : "../assets/photos/optimized/" + id;
        var button = document.createElement("button");
        var image = document.createElement("img");
        button.className = "gallery-item";
        button.type = "button";
        button.dataset.full = src;
        button.dataset.caption = filename;
        button.dataset.photoId = id;
        image.src = src;
        image.alt = filename;
        image.dataset.photoId = id;
        button.appendChild(image);
        grid.appendChild(button);
      });
      });
    } catch (error) {
      localStorage.removeItem("digital-bodies-photo-selection-v2");
      return Promise.resolve();
    }
  }

  function loadTemporaryUploads(ids) {
    var uploadIds = ids.filter(function (id) { return id.indexOf("upload:") === 0; });
    if (!uploadIds.length || !window.indexedDB) return Promise.resolve({});
    return new Promise(function (resolve) {
      var request = indexedDB.open("digital-bodies-photo-workbench", 1);
      request.onupgradeneeded = function () {
        request.result.createObjectStore("uploads", { keyPath: "id" });
      };
      request.onerror = function () { resolve({}); };
      request.onsuccess = function () {
        var result = {};
        var transaction = request.result.transaction("uploads", "readonly");
        var store = transaction.objectStore("uploads");
        uploadIds.forEach(function (id) {
          var itemRequest = store.get(id);
          itemRequest.onsuccess = function () {
            if (itemRequest.result) {
              result[id] = {
                file: itemRequest.result.file,
                src: URL.createObjectURL(itemRequest.result.blob)
              };
            }
          };
        });
        transaction.oncomplete = function () { resolve(result); };
        transaction.onerror = function () { resolve(result); };
      };
    });
  }

  var photoPreviewReady = applyPhotoSelectionPreview();

  var channelNames = {
    "01": "SPACE_LISTENING",
    "02": "BODY_MEMORY",
    "03": "SOUND_TRACE",
    "04": "MATERIAL_SYSTEM",
    "05": "IMAGE_DELAY",
    "06": "BUFFERING",
    "07": "FUTURE_ARCHIVE"
  };
  var pageMatch = window.location.pathname.match(/tema-(\d{2})\.html$/);
  var activeChannel = pageMatch ? channelNames[pageMatch[1]] : "MEMORY_INDEX";

  function createSignalMonitor() {
    var monitor = document.createElement("div");
    monitor.className = "signal-monitor";
    monitor.setAttribute("aria-hidden", "true");
    monitor.innerHTML =
      "<span>CHANNEL</span><strong>" + activeChannel + "</strong>" +
      "<span>BODY</span><strong class='is-live'>DETECTED</strong>" +
      "<span>LATENCY</span><strong data-latency>024 MS</strong>";
    var header = document.querySelector(".site-header");
    if (header) {
      header.insertBefore(monitor, header.querySelector(".top-nav"));
    } else {
      document.body.appendChild(monitor);
    }
    var latency = monitor.querySelector("[data-latency]");
    window.setInterval(function () {
      latency.textContent = String(18 + Math.floor(Math.random() * 38)).padStart(3, "0") + " MS";
    }, 2400);
  }

  function prepareImageTraces() {
    document.querySelectorAll(".gallery-item").forEach(function (button) {
      var image = button.querySelector("img");
      if (image) button.style.setProperty("--ghost-image", 'url("' + image.src + '")');
    });
  }

  function distributePhotosThroughQuestions() {
    var questions = Array.prototype.slice.call(document.querySelectorAll(".qa-block.compact:not(.note)"));
    var galleryImages = Array.prototype.slice.call(document.querySelectorAll(".gallery-grid .gallery-item img"));
    if (!questions.length || !galleryImages.length) return;
    var placements = {};
    try {
      var state = JSON.parse(localStorage.getItem("digital-bodies-photo-selection-v2"));
      placements = (pageMatch && state && state[pageMatch[1]] && state[pageMatch[1]].placements) || {};
    } catch (error) {}

    galleryImages.forEach(function (sourceImage, index) {
      var sourceButton = sourceImage.closest(".gallery-item");
      var photoId = sourceImage.dataset.photoId ||
        (sourceButton && sourceButton.dataset.photoId) ||
        (sourceButton && sourceButton.dataset.full.replace("../assets/photos/optimized/", "")) || "";
      var assigned = Number(placements[photoId] || 0);
      var questionIndex = assigned ? Math.min(questions.length - 1, Math.max(0, assigned - 1)) : Math.min(
        questions.length - 1,
        Math.max(0, Math.round(((index + 1) * questions.length) / (galleryImages.length + 1)) - 1)
      );
      var figure = document.createElement("figure");
      var image = document.createElement("img");
      var caption = document.createElement("figcaption");
      figure.className = "text-photo";
      figure.dataset.photoId = photoId;
      figure.dataset.questionIndex = String(questionIndex + 1);
      image.src = sourceImage.src;
      image.alt = sourceImage.alt;
      image.loading = "lazy";
      caption.textContent = "MEDIA_" + String(index + 1).padStart(2, "0") + " / " + sourceImage.alt;
      figure.appendChild(image);
      figure.appendChild(caption);
      questions[questionIndex].appendChild(figure);
    });
  }

  function prepareInlinePhotoEditor() {
    if (!pageMatch) return;
    var headerNav = document.querySelector(".site-header .top-nav");
    var questions = Array.prototype.slice.call(document.querySelectorAll(".qa-block.compact:not(.note)"));
    if (!headerNav || !questions.length) return;

    var themeNumber = pageMatch[1];
    var storageKey = "digital-bodies-photo-selection-v2";
    var picker = document.createElement("div");
    var editButton = document.createElement("button");
    var uploadInput = document.createElement("input");
    var editorMode = false;
    var pickerTarget = null;
    var pickerMode = "add";
    var archivePhotos = [];

    editButton.className = "inline-photo-edit-toggle";
    editButton.type = "button";
    editButton.textContent = "EDITAR IMAGENES";
    headerNav.appendChild(editButton);

    picker.className = "inline-photo-picker";
    picker.hidden = true;
    picker.innerHTML =
      "<div class='inline-photo-picker-head'><strong>ARCHIVE_IMAGE_PICKER</strong>" +
      "<button type='button' data-inline-upload>SUBIR NUEVA</button>" +
      "<button type='button' data-inline-close>CERRAR</button></div>" +
      "<div class='inline-photo-picker-grid' data-inline-picker-grid></div>";
    document.body.appendChild(picker);

    uploadInput.type = "file";
    uploadInput.accept = "image/*";
    uploadInput.hidden = true;
    document.body.appendChild(uploadInput);

    var archiveScript = document.createElement("script");
    archiveScript.src = "../tools/selector-data.js";
    archiveScript.onload = function () {
      var themeData = window.PHOTO_SELECTOR_DATA && window.PHOTO_SELECTOR_DATA.themes.find(function (theme) {
        return theme.number === themeNumber;
      });
      archivePhotos = themeData ? themeData.photos : [];
      if (!picker.hidden) renderPicker();
    };
    document.head.appendChild(archiveScript);

    function readState() {
      var allState = {};
      try { allState = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (error) {}
      if (!allState[themeNumber]) {
        allState[themeNumber] = {
          selected: Array.prototype.map.call(document.querySelectorAll(".gallery-item"), function (item) {
            return item.dataset.photoId || item.dataset.full.replace("../assets/photos/optimized/", "");
          }),
          placements: {}
        };
      }
      allState[themeNumber].placements = allState[themeNumber].placements || {};
      return allState;
    }

    function saveState(allState) {
      localStorage.setItem(storageKey, JSON.stringify(allState));
    }

    function reloadWithEditor() {
      sessionStorage.setItem("digital-bodies-inline-editor", themeNumber);
      window.location.reload();
    }

    function movePhoto(id, delta) {
      var allState = readState();
      var selection = allState[themeNumber];
      var current = Number(selection.placements[id] || 0);
      if (!current) {
        var figure = document.querySelector('.text-photo[data-photo-id="' + CSS.escape(id) + '"]');
        current = figure ? Number(figure.dataset.questionIndex) : 1;
      }
      selection.placements[id] = Math.min(questions.length, Math.max(1, current + delta));
      saveState(allState);
      reloadWithEditor();
    }

    function removePhoto(id) {
      var allState = readState();
      allState[themeNumber].selected = allState[themeNumber].selected.filter(function (item) { return item !== id; });
      delete allState[themeNumber].placements[id];
      saveState(allState);
      reloadWithEditor();
    }

    function choosePhoto(id) {
      var allState = readState();
      var selection = allState[themeNumber];
      var targetQuestion = Number(pickerTarget.dataset.questionIndex);
      if (pickerMode === "replace") {
        var oldId = pickerTarget.dataset.photoId;
        var oldIndex = selection.selected.indexOf(oldId);
        selection.selected = selection.selected.filter(function (selectedId) {
          return selectedId !== id || selectedId === oldId;
        });
        oldIndex = selection.selected.indexOf(oldId);
        if (oldIndex >= 0) selection.selected[oldIndex] = id;
        else selection.selected.push(id);
        delete selection.placements[oldId];
      } else if (!selection.selected.includes(id)) {
        selection.selected.push(id);
      }
      selection.placements[id] = targetQuestion;
      saveState(allState);
      reloadWithEditor();
    }

    function renderPicker() {
      var grid = picker.querySelector("[data-inline-picker-grid]");
      var items = Array.prototype.slice.call(document.querySelectorAll(".gallery-item"));
      var choices = archivePhotos.map(function (photo) {
        return { id: photo.id, src: photo.src, label: photo.file };
      });
      items.forEach(function (item) {
        var image = item.querySelector("img");
        var id = item.dataset.photoId || item.dataset.full.replace("../assets/photos/optimized/", "");
        if (!choices.some(function (choice) { return choice.id === id; })) {
          choices.push({ id: id, src: image.src, label: image.alt });
        }
      });
      grid.innerHTML = choices.map(function (choice) {
        return "<button type='button' data-inline-choice='" + escapeHtmlAttribute(choice.id) + "'>" +
          "<img src='" + escapeHtmlAttribute(choice.src) + "' alt=''><span>" + escapeHtmlText(choice.label) + "</span></button>";
      }).join("");
    }

    function escapeHtmlText(value) {
      return String(value).replace(/[&<>]/g, function (character) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[character];
      });
    }

    function escapeHtmlAttribute(value) {
      return escapeHtmlText(value).replace(/"/g, "&quot;");
    }

    function openPicker(target, mode) {
      pickerTarget = target;
      pickerMode = mode;
      renderPicker();
      picker.hidden = false;
    }

    function addEditorControls() {
      document.querySelectorAll(".text-photo").forEach(function (figure) {
        if (figure.querySelector(".inline-photo-controls")) return;
        var controls = document.createElement("div");
        controls.className = "inline-photo-controls";
        controls.innerHTML =
          "<button type='button' data-inline-action='replace'>CAMBIAR</button>" +
          "<button type='button' data-inline-action='previous'>PREGUNTA ANTERIOR</button>" +
          "<button type='button' data-inline-action='next'>PREGUNTA SIGUIENTE</button>" +
          "<button type='button' data-inline-action='remove'>QUITAR</button>";
        figure.appendChild(controls);
      });
      questions.forEach(function (question, index) {
        if (question.querySelector(".inline-photo-add")) return;
        var add = document.createElement("button");
        add.className = "inline-photo-add";
        add.type = "button";
        add.dataset.questionIndex = String(index + 1);
        add.textContent = "+ IMAGEN AQUI / QUESTION_" + String(index + 1).padStart(2, "0");
        question.appendChild(add);
      });
    }

    function enableEditor() {
      editorMode = true;
      document.body.classList.add("inline-photo-editing");
      editButton.textContent = "CERRAR EDICION";
      addEditorControls();
    }

    editButton.addEventListener("click", function () {
      if (editorMode) {
        document.body.classList.remove("inline-photo-editing");
        editButton.textContent = "EDITAR IMAGENES";
        editorMode = false;
      } else {
        enableEditor();
      }
    });

    document.addEventListener("click", function (event) {
      var action = event.target.closest("[data-inline-action]");
      var add = event.target.closest(".inline-photo-add");
      var choice = event.target.closest("[data-inline-choice]");
      if (action) {
        var figure = action.closest(".text-photo");
        var id = figure.dataset.photoId;
        if (action.dataset.inlineAction === "replace") openPicker(figure, "replace");
        if (action.dataset.inlineAction === "previous") movePhoto(id, -1);
        if (action.dataset.inlineAction === "next") movePhoto(id, 1);
        if (action.dataset.inlineAction === "remove") removePhoto(id);
      }
      if (add) openPicker(add, "add");
      if (choice) choosePhoto(choice.dataset.inlineChoice);
      if (event.target.closest("[data-inline-close]")) picker.hidden = true;
      if (event.target.closest("[data-inline-upload]")) uploadInput.click();
    });

    uploadInput.addEventListener("change", function () {
      var file = uploadInput.files[0];
      if (!file || !pickerTarget) return;
      var request = indexedDB.open("digital-bodies-photo-workbench", 1);
      request.onupgradeneeded = function () { request.result.createObjectStore("uploads", { keyPath: "id" }); };
      request.onsuccess = function () {
        var id = "upload:" + themeNumber + ":" + Date.now() + ":" + Math.random().toString(36).slice(2);
        var transaction = request.result.transaction("uploads", "readwrite");
        transaction.objectStore("uploads").put({
          id: id,
          theme: themeNumber,
          file: file.name,
          blob: file,
          orientation: "sin revisar",
          sizeMb: Math.round(file.size / 10485.76) / 100
        });
        transaction.oncomplete = function () { choosePhoto(id); };
      };
    });

    if (sessionStorage.getItem("digital-bodies-inline-editor") === themeNumber ||
        new URLSearchParams(window.location.search).has("edit-images")) {
      sessionStorage.removeItem("digital-bodies-inline-editor");
      enableEditor();
    }
  }

  function prepareHeroSignal() {
    var hero = document.querySelector(".home-hero");
    var image = hero && hero.querySelector(".hero-media img");
    if (!hero || !image || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    hero.addEventListener("pointermove", function (event) {
      var bounds = hero.getBoundingClientRect();
      var x = (event.clientX - bounds.left) / bounds.width - .5;
      var y = (event.clientY - bounds.top) / bounds.height - .5;
      image.style.transform = "scale(1.018) translate(" + (x * -5) + "px, " + (y * -5) + "px)";
    });
    hero.addEventListener("pointerleave", function () {
      image.style.transform = "";
    });
  }

  function prepareTimecode() {
    var clock = document.querySelector("[data-clock]");
    if (!clock) return;
    function updateClock() {
      clock.textContent = new Date().toLocaleTimeString("es-ES", { hour12: false });
    }
    updateClock();
    window.setInterval(updateClock, 1000);
  }

  function prepareTransitions() {
    window.addEventListener("pageshow", function () {
      document.body.classList.remove("is-buffering");
    });
    document.querySelectorAll("a[href]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || link.target === "_blank") return;
        var target = new URL(link.href, window.location.href);
        if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return;
        event.preventDefault();
        document.body.classList.add("is-buffering");
        window.setTimeout(function () { window.location.href = target.href; }, 140);
      });
    });
  }

  function prepareReadingMode() {
    var questions = Array.prototype.slice.call(document.querySelectorAll(".qa-block.compact:not(.note)"));
    var header = document.querySelector(".site-header");
    if (!questions.length || !header) return;

    var button = document.createElement("button");
    button.className = "reading-mode-button";
    button.type = "button";
    button.title = "Modo lectura a pantalla completa";
    button.setAttribute("aria-label", "Activar modo lectura a pantalla completa");
    button.textContent = "⛶";
    header.querySelector(".top-nav").prepend(button);

    var hud = document.createElement("div");
    hud.className = "reading-hud";
    hud.innerHTML = "<span data-reading-channel>" + activeChannel + "</span><span data-reading-progress></span><button type='button' data-reading-close aria-label='Salir del modo lectura' title='Salir del modo lectura'>×</button>";
    document.body.appendChild(hud);

    var currentIndex = 0;
    var progress = hud.querySelector("[data-reading-progress]");

    function showQuestion(index) {
      questions.forEach(function (question, questionIndex) {
        question.classList.toggle("is-reading-current", questionIndex === index);
      });
      currentIndex = index;
      progress.textContent = "QUESTION_" + String(index + 1).padStart(2, "0") + " / " + String(questions.length).padStart(2, "0");
      window.scrollTo(0, 0);
    }

    function enterReadingMode() {
      var nearest = 0;
      var distance = Infinity;
      questions.forEach(function (question, index) {
        var currentDistance = Math.abs(question.getBoundingClientRect().top);
        if (currentDistance < distance) {
          distance = currentDistance;
          nearest = index;
        }
      });
      document.body.classList.add("reading-mode");
      showQuestion(nearest);
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    }

    function exitReadingMode() {
      document.body.classList.remove("reading-mode");
      questions.forEach(function (question) { question.classList.remove("is-reading-current"); });
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
    }

    function nextQuestion() {
      if (currentIndex >= questions.length - 1) {
        exitReadingMode();
        return;
      }
      showQuestion(currentIndex + 1);
    }

    button.addEventListener("click", function (event) {
      event.stopPropagation();
      enterReadingMode();
    });
    hud.querySelector("[data-reading-close]").addEventListener("click", function (event) {
      event.stopPropagation();
      exitReadingMode();
    });
    document.addEventListener("click", function (event) {
      if (!document.body.classList.contains("reading-mode")) return;
      if (event.target.closest("[data-reading-close]")) return;
      nextQuestion();
    });
    document.addEventListener("keydown", function (event) {
      if (!document.body.classList.contains("reading-mode")) return;
      if (event.key === "Escape") exitReadingMode();
      if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
        event.preventDefault();
        nextQuestion();
      }
      if (event.key === "ArrowLeft" && currentIndex > 0) {
        event.preventDefault();
        showQuestion(currentIndex - 1);
      }
    });
    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement && document.body.classList.contains("reading-mode")) {
        exitReadingMode();
      }
    });
  }

  createSignalMonitor();
  prepareArchiveEntrance();
  photoPreviewReady.then(function () {
    prepareImageTraces();
    distributePhotosThroughQuestions();
    prepareInlinePhotoEditor();
  });
  prepareHeroSignal();
  prepareTimecode();
  prepareTransitions();
  prepareReadingMode();

  var links = Array.prototype.slice.call(document.querySelectorAll(".theme-rail a[href^='#']"));
  var sections = links
    .map(function (link) {
      return document.querySelector(link.getAttribute("href"));
    })
    .filter(Boolean);

  function setActiveLink() {
    if (!links.length) return;
    var current = sections[0];
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= 120) {
        current = section;
      }
    });
    links.forEach(function (link) {
      link.classList.toggle("is-active", link.getAttribute("href") === "#" + current.id);
    });
  }

  window.addEventListener("scroll", setActiveLink, { passive: true });
  setActiveLink();

  var modal = document.querySelector("[data-modal]");
  if (!modal) return;

  var modalImage = modal.querySelector("[data-modal-image]");
  var modalCaption = modal.querySelector("[data-modal-caption]");
  var closeButton = modal.querySelector("[data-close]");

  function openModal(button) {
    var img = button.querySelector("img");
    modalImage.src = button.getAttribute("data-full");
    modalImage.alt = img ? img.alt : "";
    modalCaption.textContent = button.getAttribute("data-caption") || "";
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeButton.focus();
  }

  function closeModal() {
    modal.hidden = true;
    modalImage.src = "";
    document.body.style.overflow = "";
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest(".gallery-item");
    if (button) openModal(button);
  });

  closeButton.addEventListener("click", closeModal);
  modal.addEventListener("click", function (event) {
    if (event.target === modal) closeModal();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.hidden) closeModal();
  });
})();
