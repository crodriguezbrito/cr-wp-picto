/**
 * Arasaac Canvas Studio v18.3 - Profesional
 * Exportación a imagen + Impresión mejorada (8 pictos) + Orientación
 */

(function() {
    'use strict';

    // === CONSTANTES ===
    const CHROMATIC_CONFIG = {
        skins: {
            white: '#F5E5DE',
            black: '#A65C17',
            assian: '#F4ECAD',
            mulatto: '#E3AB72',
            aztec: '#CF9D7C'
        },
        hairs: {
            brown: '#A65E26',
            blonde: '#FDD700',
            red: '#ED4120',
            black: '#020100',
            gray: '#EFEFEF',
            darkGray: '#AAABAB',
            darkBrown: '#6A2703'
        }
    };

    const DEFAULT_SETTINGS = {
        skin: 'white',
        hair: 'brown',
        plural: false,
        tense: 'present',
        strike: false,
        color: '#22c55e'
    };

    const TENSE_TO_ACTION = {
        present: null,
        past: 'past',
        future: 'future'
    };

    // === UTILIDADES ===
    const Utils = {
        debounce(func, wait) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        },

        showToast(message, type = 'info') {
            const toast = document.getElementById('v18-toast');
            if (!toast) return;

            toast.textContent = message;
            toast.className = `v18-toast ${type}`;
            toast.style.display = 'block';

            setTimeout(() => {
                toast.style.display = 'none';
            }, 3000);
        },

        escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        },

        sanitizeSettings(settings) {
            const sanitized = { ...DEFAULT_SETTINGS };
            
            if (settings.skin && CHROMATIC_CONFIG.skins[settings.skin]) {
                sanitized.skin = settings.skin;
            }
            if (settings.hair && CHROMATIC_CONFIG.hairs[settings.hair]) {
                sanitized.hair = settings.hair;
            }
            sanitized.plural = Boolean(settings.plural);
            sanitized.strike = Boolean(settings.strike);
            
            if (['present', 'past', 'future'].includes(settings.tense)) {
                sanitized.tense = settings.tense;
            }
            
            if (settings.color && /^#[0-9A-F]{6}$/i.test(settings.color)) {
                sanitized.color = settings.color;
            }
            
            return sanitized;
        },

        buildPictogramURL(id, settings, isCustom = false) {
            if (isCustom) {
                return id;
            }

            const params = new URLSearchParams();
            params.append('skin', settings.skin);
            params.append('hair', settings.hair);
            
            if (settings.plural) {
                params.append('plural', '1');
            }
            
            const action = TENSE_TO_ACTION[settings.tense];
            if (action) {
                params.append('action', action);
            }
            
            return `https://api.arasaac.org/api/pictograms/${id}?${params.toString()}`;
        },

        calculateFontSize(text) {
            const baseSize = 16;
            const charCount = text.length;
            
            if (charCount <= 8) return baseSize;
            if (charCount <= 12) return baseSize * 0.9;
            if (charCount <= 16) return baseSize * 0.8;
            if (charCount <= 20) return baseSize * 0.7;
            return baseSize * 0.6;
        },

        // Descargar blob como archivo
        downloadBlob(blob, filename) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }
    };

    // === SERVICIO DE API ===
    const ApiService = {
        async searchPictograms(query) {
            if (!query || query.trim().length === 0) {
                throw new Error('Query vacío');
            }

            const encodedQuery = encodeURIComponent(query.trim());
            const response = await fetch(
                `https://api.arasaac.org/api/pictograms/es/search/${encodedQuery}`
            );

            if (!response.ok) {
                throw new Error('Error en la búsqueda');
            }

            return response.json();
        },

        async saveCanvas(postId, title, pictogramData) {
            const response = await fetch(window.arasaacConfig.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-WP-Nonce': window.arasaacConfig.nonce
                },
                body: JSON.stringify({
                    post_id: postId,
                    title: title,
                    pictogram_data: pictogramData
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Error al guardar');
            }

            return response.json();
        }
    };

    // === SERVICIO DE EXPORTACIÓN ===
    const ExportService = {
        async exportAsImage(grid, title, orientation = 'landscape') {
            const cards = Array.from(grid.querySelectorAll('.v18-card'));
            
            if (cards.length === 0) {
                throw new Error('No hay pictogramas para exportar');
            }

            // Configuración según orientación
            const config = orientation === 'landscape' 
                ? { cols: 4, rows: 2, width: 2970, height: 2100 } // A4 landscape 300dpi
                : { cols: 2, rows: 4, width: 2100, height: 2970 }; // A4 portrait 300dpi

            const cardWidth = (config.width - (config.cols + 1) * 40) / config.cols;
            const cardHeight = (config.height - (config.rows + 1) * 40) / config.rows;

            // Crear canvas
            const canvas = document.createElement('canvas');
            canvas.width = config.width;
            canvas.height = config.height;
            const ctx = canvas.getContext('2d');

            // Fondo blanco
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, config.width, config.height);

            // Renderizar cada card
            const cardsPerPage = config.cols * config.rows;
            const cardsToExport = cards.slice(0, cardsPerPage);

            for (let i = 0; i < cardsToExport.length; i++) {
                const card = cardsToExport[i];
                const row = Math.floor(i / config.cols);
                const col = i % config.cols;
                const x = 40 + col * (cardWidth + 40);
                const y = 40 + row * (cardHeight + 40);

                await this._renderCard(ctx, card, x, y, cardWidth, cardHeight);
            }

            // Convertir a blob
            return new Promise((resolve) => {
                canvas.toBlob((blob) => {
                    resolve(blob);
                }, 'image/png', 1.0);
            });
        },

        async _renderCard(ctx, card, x, y, width, height) {
            const borderColor = card.querySelector('.v18-card-inner').style.borderColor || '#22c55e';
            const img = card.querySelector('.v18-main-img');
            const label = card.querySelector('.v18-label-in').value;
            const hasStrike = card.querySelector('.v18-strike') !== null;

            // Borde exterior negro
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 4;
            ctx.strokeRect(x, y, width, height);

            // Área de imagen (80% superior)
            const imgAreaHeight = height * 0.8;
            const labelAreaHeight = height * 0.2;

            // Borde de color del pictograma
            const borderWidth = 10;
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = borderWidth;
            const imgX = x + 20;
            const imgY = y + 20;
            const imgW = width - 40;
            const imgH = imgAreaHeight - 40;
            ctx.strokeRect(imgX, imgY, imgW, imgH);

            // Dibujar imagen
            if (img.src && img.complete) {
                try {
                    const image = await this._loadImage(img.src);
                    const padding = borderWidth + 5;
                    ctx.drawImage(
                        image,
                        imgX + padding,
                        imgY + padding,
                        imgW - padding * 2,
                        imgH - padding * 2
                    );
                } catch (e) {
                    console.warn('No se pudo cargar imagen:', e);
                }
            }

            // Tachado si existe
            if (hasStrike) {
                ctx.strokeStyle = '#dc2626';
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.moveTo(imgX + borderWidth, imgY + borderWidth);
                ctx.lineTo(imgX + imgW - borderWidth, imgY + imgH - borderWidth);
                ctx.moveTo(imgX + imgW - borderWidth, imgY + borderWidth);
                ctx.lineTo(imgX + borderWidth, imgY + imgH - borderWidth);
                ctx.stroke();
            }

            // Área de etiqueta (FONDO BLANCO, TEXTO NEGRO, BORDE NEGRO)
            const labelY = y + imgAreaHeight;
            ctx.fillStyle = '#FFFFFF'; // FONDO BLANCO
            ctx.fillRect(x, labelY, width, labelAreaHeight);
            
            ctx.strokeStyle = '#000000'; // BORDE NEGRO
            ctx.lineWidth = 2;
            ctx.strokeRect(x, labelY, width, labelAreaHeight);

            // Texto NEGRO
            ctx.fillStyle = '#000000'; // TEXTO NEGRO
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // Ajustar tamaño de fuente según longitud
            const fontSize = this._calculateCanvasFontSize(label, width);
            ctx.font = `bold ${fontSize}px Arial, sans-serif`;

            // Dividir en líneas si es muy largo
            const maxWidth = width - 40;
            const lines = this._wrapText(ctx, label.toUpperCase(), maxWidth);
            const lineHeight = fontSize * 1.2;
            const totalHeight = lines.length * lineHeight;
            const startY = labelY + (labelAreaHeight - totalHeight) / 2 + fontSize / 2;

            lines.forEach((line, i) => {
                ctx.fillText(line, x + width / 2, startY + i * lineHeight);
            });
        },

        _loadImage(src) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = src;
            });
        },

        _calculateCanvasFontSize(text, maxWidth) {
            const charCount = text.length;
            let baseSize = 48;
            
            if (charCount <= 8) return baseSize;
            if (charCount <= 12) return baseSize * 0.85;
            if (charCount <= 16) return baseSize * 0.7;
            if (charCount <= 20) return baseSize * 0.6;
            return baseSize * 0.5;
        },

        _wrapText(ctx, text, maxWidth) {
            const words = text.split(' ');
            const lines = [];
            let currentLine = words[0];

            for (let i = 1; i < words.length; i++) {
                const testLine = currentLine + ' ' + words[i];
                const metrics = ctx.measureText(testLine);
                
                if (metrics.width > maxWidth) {
                    lines.push(currentLine);
                    currentLine = words[i];
                } else {
                    currentLine = testLine;
                }
            }
            lines.push(currentLine);

            return lines;
        }
    };

    // === GESTOR DE TARJETAS ===
    class CardManager {
        constructor(grid) {
            this.grid = grid;
        }

        create(id, label, keyword = null, settings = {}, isCustom = false) {
            const sanitizedSettings = Utils.sanitizeSettings(settings);
            const searchKeyword = keyword || label;
            
            const card = document.createElement('div');
            card.className = 'v18-card';
            card.dataset.id = id;
            card.dataset.skin = sanitizedSettings.skin;
            card.dataset.hair = sanitizedSettings.hair;
            card.dataset.isCustom = isCustom ? 'true' : 'false';
            card.dataset.keyword = searchKeyword.toLowerCase();
            card.setAttribute('role', 'listitem');
            card.setAttribute('aria-label', `Pictograma: ${label}`);

            card.innerHTML = this._generateCardHTML(label, sanitizedSettings, isCustom);
            this.grid.appendChild(card);
            this._updateCardImage(card);
            this._adjustLabelFontSize(card);
            
            return card;
        }

        _generateCardHTML(label, settings, isCustom) {
            const skinsHTML = Object.entries(CHROMATIC_CONFIG.skins)
                .map(([key, color]) => {
                    const isActive = settings.skin === key ? 'active' : '';
                    return `<div class="sw ${isActive}" 
                                 data-type="skin" 
                                 data-val="${key}" 
                                 style="background:${color}"
                                 role="radio"
                                 aria-checked="${isActive ? 'true' : 'false'}"
                                 aria-label="Piel ${key}"
                                 tabindex="${isActive ? '0' : '-1'}"></div>`;
                }).join('');

            const hairsHTML = Object.entries(CHROMATIC_CONFIG.hairs)
                .map(([key, color]) => {
                    const isActive = settings.hair === key ? 'active' : '';
                    return `<div class="sw ${isActive}" 
                                 data-type="hair" 
                                 data-val="${key}" 
                                 style="background:${color}"
                                 role="radio"
                                 aria-checked="${isActive ? 'true' : 'false'}"
                                 aria-label="Pelo ${key}"
                                 tabindex="${isActive ? '0' : '-1'}"></div>`;
                }).join('');

            const chromaSection = isCustom ? '' : `
                <div class="v18-s-box">
                    <label>Piel</label>
                    <div class="v18-sw-grid" role="radiogroup" aria-label="Selector de tono de piel">
                        ${skinsHTML}
                    </div>
                </div>
                
                <div class="v18-s-box">
                    <label>Pelo</label>
                    <div class="v18-sw-grid" role="radiogroup" aria-label="Selector de color de pelo">
                        ${hairsHTML}
                    </div>
                </div>`;

            const uniqueId = `settings-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

            return `
                <div class="v18-card-top no-print">
                    <button class="btn-swap" aria-label="Cambiar pictograma">
                        🔄 Cambiar
                    </button>
                    <button class="btn-del" aria-label="Eliminar pictograma">
                        &times;
                    </button>
                </div>
                
                <div class="v18-card-inner" style="border-color:${settings.color}">
                    <div class="v18-stack">
                        <img class="v18-main-img" 
                             src="" 
                             alt="${Utils.escapeHtml(label)}"
                             loading="lazy"
                             crossorigin="anonymous">
                        ${settings.strike ? '<div class="v18-sym v18-strike" aria-hidden="true"></div>' : ''}
                    </div>
                </div>
                
                <div class="v18-card-label">
                    <input type="text" 
                           class="v18-label-in" 
                           value="${Utils.escapeHtml(label.toUpperCase())}"
                           aria-label="Etiqueta del pictograma"
                           maxlength="100">
                </div>
                
                <button class="v18-config-toggle no-print" 
                        aria-expanded="false"
                        aria-controls="${uniqueId}">
                    ${isCustom ? 'Opciones de Gramática' : 'Opciones de Piel, Pelo y Gramática'}
                </button>
                
                <div class="v18-settings-panel no-print" 
                     id="${uniqueId}"
                     role="region"
                     aria-label="Panel de configuración">
                    ${chromaSection}
                    
                    <div class="v18-s-row">
                        <div>
                            <label>
                                <input type="checkbox" 
                                       class="cfg-plural" 
                                       ${settings.plural ? 'checked' : ''}
                                       ${isCustom ? 'disabled' : ''}
                                       aria-label="Plural">
                                Plural ${isCustom ? '(N/A)' : ''}
                            </label>
                        </div>
                        <div>
                            <label>
                                <input type="checkbox" 
                                       class="cfg-strike" 
                                       ${settings.strike ? 'checked' : ''}
                                       aria-label="Tachado">
                                Tachado
                            </label>
                        </div>
                        <div>
                            <input type="color" 
                                   class="cfg-color" 
                                   value="${settings.color}"
                                   aria-label="Color del borde">
                        </div>
                    </div>
                    
                    <div class="v18-s-box">
                        <label for="tense-${uniqueId}">Tiempo Verbal</label>
                        <select class="cfg-tense" 
                                id="tense-${uniqueId}"
                                ${isCustom ? 'disabled' : ''}
                                aria-label="Selector de tiempo verbal">
                            <option value="present" ${settings.tense === 'present' ? 'selected' : ''}>
                                Presente ${isCustom ? '(N/A)' : ''}
                            </option>
                            <option value="past" ${settings.tense === 'past' ? 'selected' : ''}>
                                Pasado
                            </option>
                            <option value="future" ${settings.tense === 'future' ? 'selected' : ''}>
                                Futuro
                            </option>
                        </select>
                    </div>
                </div>
            `;
        }

        update(card) {
            this._updateCardImage(card);
            this._adjustLabelFontSize(card);
        }

        _updateCardImage(card) {
            const skin = card.dataset.skin;
            const hair = card.dataset.hair;
            const id = card.dataset.id;
            const isCustom = card.dataset.isCustom === 'true';
            
            const isPlural = card.querySelector('.cfg-plural').checked;
            const isStrike = card.querySelector('.cfg-strike').checked;
            const tense = card.querySelector('.cfg-tense').value;
            const color = card.querySelector('.cfg-color').value;

            const currentSettings = {
                skin,
                hair,
                plural: isPlural,
                tense,
                strike: isStrike,
                color
            };

            const img = card.querySelector('.v18-main-img');
            img.src = Utils.buildPictogramURL(id, currentSettings, isCustom);

            card.querySelector('.v18-card-inner').style.borderColor = color;

            const existingStrike = card.querySelector('.v18-strike');
            if (isStrike && !existingStrike) {
                const strikeDiv = document.createElement('div');
                strikeDiv.className = 'v18-sym v18-strike';
                strikeDiv.setAttribute('aria-hidden', 'true');
                card.querySelector('.v18-stack').appendChild(strikeDiv);
            } else if (!isStrike && existingStrike) {
                existingStrike.remove();
            }
        }

        _adjustLabelFontSize(card) {
            const input = card.querySelector('.v18-label-in');
            const text = input.value;
            const fontSize = Utils.calculateFontSize(text);
            input.style.fontSize = `${fontSize}px`;
        }

        remove(card) {
            if (confirm(window.arasaacConfig.i18n.confirmDelete)) {
                card.remove();
            }
        }

        swap(card, newId, newKeyword, isCustom = false) {
            card.dataset.id = newId;
            card.dataset.keyword = newKeyword.toLowerCase();
            card.dataset.isCustom = isCustom ? 'true' : 'false';
            
            const currentIsCustom = card.dataset.isCustom === 'true';
            if (isCustom !== currentIsCustom) {
                const label = card.querySelector('.v18-label-in').value;
                const settings = this._extractSettings(card);
                const parent = card.parentNode;
                const newCard = this.create(newId, label, newKeyword, settings, isCustom);
                parent.replaceChild(newCard, card);
            } else {
                this._updateCardImage(card);
            }
        }

        _extractSettings(card) {
            return {
                skin: card.dataset.skin,
                hair: card.dataset.hair,
                plural: card.querySelector('.cfg-plural').checked,
                tense: card.querySelector('.cfg-tense').value,
                strike: card.querySelector('.cfg-strike').checked,
                color: card.querySelector('.cfg-color').value
            };
        }

        serialize() {
            return Array.from(this.grid.querySelectorAll('.v18-card')).map(card => ({
                id: card.dataset.id,
                label: card.querySelector('.v18-label-in').value,
                keyword: card.dataset.keyword,
                isCustom: card.dataset.isCustom === 'true',
                settings: {
                    skin: card.dataset.skin,
                    hair: card.dataset.hair,
                    plural: card.querySelector('.cfg-plural').checked,
                    tense: card.querySelector('.cfg-tense').value,
                    strike: card.querySelector('.cfg-strike').checked,
                    color: card.querySelector('.cfg-color').value
                }
            }));
        }
    }

    // === APLICACIÓN PRINCIPAL ===
    class ArasaacApp {
        constructor() {
            this.targetCard = null;
            this.isLoading = false;
            this.printOrientation = 'landscape'; // Por defecto horizontal
            this.init();
        }

        init() {
            this.cacheDOMElements();
            this.cardManager = new CardManager(this.dom.grid);
            this.setupEventListeners();
            this.loadExistingData();
            this.initSortable();
        }

        cacheDOMElements() {
            this.dom = {
                root: document.getElementById('v18-app'),
                grid: document.getElementById('v18-print-zone'),
                modalSearch: document.getElementById('v18-modal-search'),
                modalSave: document.getElementById('v18-modal-save'),
                modalExport: document.getElementById('v18-modal-export'),
                inputQuery: document.getElementById('v18-q'),
                results: document.getElementById('v18-results'),
                titleInput: document.getElementById('v18-title-input'),
                uploadInput: document.getElementById('v18-upload-custom')
            };
        }

        setupEventListeners() {
            document.getElementById('v18-btn-add')
                .addEventListener('click', () => this.openSearchModal());
            
            document.getElementById('v18-btn-save')
                .addEventListener('click', () => this.openSaveModal());
            
            document.getElementById('v18-btn-export')
                .addEventListener('click', () => this.openExportModal());

            this.dom.uploadInput.addEventListener('change', (e) => this.handleCustomUpload(e));

            const searchHandler = Utils.debounce(() => this.performSearch(), 300);
            document.getElementById('v18-do-search')
                .addEventListener('click', searchHandler);
            
            this.dom.inputQuery.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    searchHandler();
                }
            });

            document.querySelectorAll('.v18-close, [data-action="close-save"], [data-action="close-export"]')
                .forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const modal = e.target.closest('.v18-modal');
                        if (modal) this.closeModal(modal);
                    });
                });

            document.getElementById('v18-final-save')
                .addEventListener('click', () => this.saveCanvas());

            // Orientación de impresión
            document.querySelectorAll('.v18-orientation-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.printOrientation = btn.dataset.orientation;
                    document.querySelectorAll('.v18-orientation-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                });
            });

            // Botones de exportación
            document.getElementById('v18-export-print').addEventListener('click', () => this.printCanvas());
            document.getElementById('v18-export-image').addEventListener('click', () => this.exportAsImage());

            this.dom.grid.addEventListener('click', (e) => this.handleGridClick(e));
            this.dom.grid.addEventListener('change', (e) => this.handleGridChange(e));
            this.dom.grid.addEventListener('input', (e) => this.handleGridInput(e));

            this.dom.results.addEventListener('click', (e) => {
                if (e.target.tagName === 'IMG') {
                    this.selectPictogram(e.target);
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const openModal = document.querySelector('.v18-modal[style*="flex"]');
                    if (openModal) this.closeModal(openModal);
                }
            });
        }

        handleGridClick(e) {
            const card = e.target.closest('.v18-card');
            if (!card) return;

            if (e.target.classList.contains('btn-del')) {
                this.cardManager.remove(card);
            }

            if (e.target.classList.contains('btn-swap')) {
                this.targetCard = card;
                const keyword = card.dataset.keyword;
                this.dom.inputQuery.value = keyword;
                this.openSearchModal();
                if (keyword) {
                    setTimeout(() => this.performSearch(), 100);
                }
            }

            if (e.target.classList.contains('v18-config-toggle')) {
                this.toggleSettingsPanel(card);
            }

            if (e.target.classList.contains('sw')) {
                this.handleSwatchClick(card, e.target);
            }
        }

        handleGridChange(e) {
            const card = e.target.closest('.v18-card');
            if (card) {
                this.cardManager.update(card);
            }
        }

        handleGridInput(e) {
            if (e.target.classList.contains('v18-label-in')) {
                const card = e.target.closest('.v18-card');
                card.setAttribute('aria-label', `Pictograma: ${e.target.value}`);
                this.cardManager._adjustLabelFontSize(card);
            }
        }

        toggleSettingsPanel(card) {
            const panel = card.querySelector('.v18-settings-panel');
            const toggle = card.querySelector('.v18-config-toggle');
            const isVisible = panel.style.display === 'block';

            document.querySelectorAll('.v18-settings-panel').forEach(p => {
                p.style.display = 'none';
            });
            document.querySelectorAll('.v18-config-toggle').forEach(t => {
                t.setAttribute('aria-expanded', 'false');
            });

            if (!isVisible) {
                panel.style.display = 'block';
                toggle.setAttribute('aria-expanded', 'true');
            }
        }

        handleSwatchClick(card, swatch) {
            const type = swatch.dataset.type;
            const value = swatch.dataset.val;

            card.dataset[type] = value;

            card.querySelectorAll(`.sw[data-type="${type}"]`).forEach(sw => {
                sw.classList.remove('active');
                sw.setAttribute('aria-checked', 'false');
                sw.setAttribute('tabindex', '-1');
            });

            swatch.classList.add('active');
            swatch.setAttribute('aria-checked', 'true');
            swatch.setAttribute('tabindex', '0');

            this.cardManager.update(card);
        }

        openSearchModal() {
            this.dom.modalSearch.style.display = 'flex';
            this.dom.inputQuery.focus();
            this.dom.inputQuery.select();
        }

        openSaveModal() {
            this.dom.modalSave.style.display = 'flex';
            this.dom.titleInput.focus();
        }

        openExportModal() {
            const cards = this.dom.grid.querySelectorAll('.v18-card');
            if (cards.length === 0) {
                Utils.showToast('Añade al menos un pictograma para exportar', 'warning');
                return;
            }
            this.dom.modalExport.style.display = 'flex';
        }

        closeModal(modal) {
            modal.style.display = 'none';
        }

        async performSearch() {
            const query = this.dom.inputQuery.value.trim();
            
            if (!query) {
                Utils.showToast('Por favor, introduce un término de búsqueda', 'warning');
                return;
            }

            this.dom.results.innerHTML = `<p>${window.arasaacConfig.i18n.searching}</p>`;
            this.dom.results.setAttribute('aria-busy', 'true');

            try {
                const data = await ApiService.searchPictograms(query);
                
                if (data.length === 0) {
                    this.dom.results.innerHTML = `<p>${window.arasaacConfig.i18n.noResults}</p>`;
                } else {
                    this.renderSearchResults(data);
                }
            } catch (error) {
                console.error('Error en búsqueda:', error);
                this.dom.results.innerHTML = '<p>Error al buscar. Intenta de nuevo.</p>';
                Utils.showToast('Error en la búsqueda', 'error');
            } finally {
                this.dom.results.setAttribute('aria-busy', 'false');
            }
        }

        renderSearchResults(data) {
            this.dom.results.innerHTML = '';
            
            data.forEach(pictogram => {
                const img = document.createElement('img');
                img.src = `https://static.arasaac.org/pictograms/${pictogram._id}/${pictogram._id}_300.png`;
                img.alt = pictogram.keywords[0]?.keyword || 'Pictograma';
                img.dataset.id = pictogram._id;
                img.dataset.keyword = pictogram.keywords[0]?.keyword || '';
                img.setAttribute('tabindex', '0');
                img.setAttribute('role', 'button');
                img.setAttribute('aria-label', `Seleccionar ${img.alt}`);

                img.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.selectPictogram(img);
                    }
                });

                this.dom.results.appendChild(img);
            });
        }

        selectPictogram(imgElement) {
            const id = imgElement.dataset.id;
            const keyword = imgElement.dataset.keyword;

            if (this.targetCard) {
                this.cardManager.swap(this.targetCard, id, keyword, false);
                this.targetCard = null;
            } else {
                this.cardManager.create(id, keyword, keyword, {}, false);
            }

            this.closeModal(this.dom.modalSearch);
            Utils.showToast('Pictograma añadido', 'success');
        }

        handleCustomUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                Utils.showToast('Por favor, selecciona una imagen válida', 'error');
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                Utils.showToast('La imagen es muy grande. Máximo 2MB', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                const dataURL = e.target.result;
                const label = file.name.replace(/\.[^/.]+$/, '');

                if (this.targetCard) {
                    this.cardManager.swap(this.targetCard, dataURL, label, true);
                    this.targetCard = null;
                } else {
                    this.cardManager.create(dataURL, label, label, {}, true);
                }

                this.closeModal(this.dom.modalSearch);
                Utils.showToast('Imagen personalizada añadida', 'success');
                
                event.target.value = '';
            };

            reader.onerror = () => {
                Utils.showToast('Error al cargar la imagen', 'error');
            };

            reader.readAsDataURL(file);
        }

        async saveCanvas() {
            if (this.isLoading) return;

            const title = this.dom.titleInput.value.trim();
            
            if (!title) {
                Utils.showToast('Por favor, introduce un título', 'warning');
                this.dom.titleInput.focus();
                return;
            }

            const data = this.cardManager.serialize();
            
            if (data.length === 0) {
                Utils.showToast('Añade al menos un pictograma', 'warning');
                return;
            }

            this.isLoading = true;
            const saveBtn = document.getElementById('v18-final-save');
            const originalText = saveBtn.textContent;
            saveBtn.innerHTML = '<span class="v18-spinner"></span> Guardando...';
            saveBtn.disabled = true;

            try {
                const postId = parseInt(this.dom.root.dataset.postid) || 0;
                const result = await ApiService.saveCanvas(postId, title, data);

                if (result.success) {
                    Utils.showToast(window.arasaacConfig.i18n.saveSuccess, 'success');
                    setTimeout(() => {
                        window.location.href = result.url;
                    }, 1000);
                }
            } catch (error) {
                console.error('Error al guardar:', error);
                Utils.showToast(error.message || window.arasaacConfig.i18n.saveError, 'error');
                saveBtn.textContent = originalText;
                saveBtn.disabled = false;
            } finally {
                this.isLoading = false;
            }
        }

        printCanvas() {
            document.querySelectorAll('.v18-settings-panel').forEach(p => {
                p.style.display = 'none';
            });
            
            // Aplicar clase de orientación al body
            document.body.className = `print-${this.printOrientation}`;
            
            setTimeout(() => {
                window.print();
                // Limpiar clase después de imprimir
                setTimeout(() => {
                    document.body.className = '';
                }, 1000);
            }, 100);
        }

        async exportAsImage() {
            const exportBtn = document.getElementById('v18-export-image');
            const originalText = exportBtn.textContent;
            
            try {
                exportBtn.innerHTML = '<span class="v18-spinner"></span> Exportando...';
                exportBtn.disabled = true;

                const title = this.dom.titleInput.value || 'secuencia-arasaac';
                const blob = await ExportService.exportAsImage(this.dom.grid, title, this.printOrientation);
                
                const filename = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
                Utils.downloadBlob(blob, filename);
                
                Utils.showToast('Imagen exportada correctamente', 'success');
                this.closeModal(this.dom.modalExport);
                
            } catch (error) {
                console.error('Error al exportar:', error);
                Utils.showToast('Error al exportar imagen: ' + error.message, 'error');
            } finally {
                exportBtn.textContent = originalText;
                exportBtn.disabled = false;
            }
        }

        loadExistingData() {
            try {
                const existingData = JSON.parse(this.dom.root.dataset.existing || '[]');
                existingData.forEach(item => {
                    this.cardManager.create(
                        item.id, 
                        item.label,
                        item.keyword || item.label,
                        item.settings,
                        item.isCustom || false
                    );
                });
            } catch (error) {
                console.error('Error al cargar datos:', error);
            }
        }

        initSortable() {
            new Sortable(this.dom.grid, {
                animation: 200,
                handle: '.v18-card-inner',
                ghostClass: 'dragging',
                onStart: () => {
                    document.querySelectorAll('.v18-settings-panel').forEach(p => {
                        p.style.display = 'none';
                    });
                    document.body.style.cursor = 'grabbing';
                },
                onEnd: () => {
                    document.body.style.cursor = '';
                }
            });
        }
    }

    // === INICIALIZACIÓN ===
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => new ArasaacApp());
    } else {
        new ArasaacApp();
    }

})();