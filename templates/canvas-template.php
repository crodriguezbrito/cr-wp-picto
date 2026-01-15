<?php
/**
 * Template: Canvas Editor v18.1
 * Variables disponibles: $post_id, $title, $data
 */

if (!defined('ABSPATH')) exit;
?>

<div id="v18-app" 
     data-existing='<?php echo esc_attr(wp_json_encode($data)); ?>' 
     data-postid='<?php echo esc_attr($post_id); ?>'
     role="application"
     aria-label="<?php esc_attr_e('Editor de Secuencias Arasaac', 'arasaac-canvas'); ?>">
    
    <!-- HEADER -->
    <div class="v18-ui-header no-print" role="banner">
        <div class="v18-brand">
            <span class="v18-badge" aria-hidden="true">AS 18</span>
            <h1 class="v18-title">
                <?php echo $title ? esc_html($title) : __('Nueva Secuencia', 'arasaac-canvas'); ?>
            </h1>
        </div>
        
        <nav class="v18-actions" aria-label="<?php esc_attr_e('Acciones principales', 'arasaac-canvas'); ?>">
            <button type="button" 
                    id="v18-btn-add" 
                    class="v18-btn btn-add"
                    aria-label="<?php esc_attr_e('Añadir nuevo pictograma', 'arasaac-canvas'); ?>">
                <span aria-hidden="true">＋</span>
                <?php _e('Añadir Pictograma', 'arasaac-canvas'); ?>
            </button>
            
            <button type="button" 
                    id="v18-btn-save" 
                    class="v18-btn btn-save"
                    aria-label="<?php esc_attr_e('Guardar secuencia', 'arasaac-canvas'); ?>">
                <span aria-hidden="true">💾</span>
                <?php _e('Guardar', 'arasaac-canvas'); ?>
            </button>
            
            <button type="button" 
                    id="v18-btn-print" 
                    class="v18-btn btn-print"
                    aria-label="<?php esc_attr_e('Imprimir secuencia en PDF', 'arasaac-canvas'); ?>">
                <span aria-hidden="true">🖨️</span>
                <?php _e('Imprimir PDF', 'arasaac-canvas'); ?>
            </button>
            
            <button type="button" 
                    id="v18-btn-export" 
                    class="v18-btn btn-export"
                    aria-label="<?php esc_attr_e('Exportar como imagen', 'arasaac-canvas'); ?>">
                <span aria-hidden="true">📤</span>
                <?php _e('Exportar Imagen', 'arasaac-canvas'); ?>
            </button>
        </nav>
    </div>

    <!-- ZONA DE IMPRESIÓN / GRID -->
    <div id="v18-print-zone" 
         class="v18-grid" 
         role="list"
         aria-label="<?php esc_attr_e('Secuencia de pictogramas', 'arasaac-canvas'); ?>">
    </div>

    <!-- MODAL DE BÚSQUEDA -->
    <div id="v18-modal-search" 
         class="v18-modal" 
         role="dialog" 
         aria-modal="true"
         aria-labelledby="v18-search-title"
         style="display: none;">
        <div class="v18-modal-box">
            <div class="v18-modal-header">
                <h2 id="v18-search-title"><?php _e('Buscador de Pictogramas', 'arasaac-canvas'); ?></h2>
                <button class="v18-close" 
                        aria-label="<?php esc_attr_e('Cerrar buscador', 'arasaac-canvas'); ?>">
                    &times;
                </button>
            </div>
            <div class="v18-modal-body">
                <div class="v18-search-bar">
                    <label for="v18-q" class="sr-only">
                        <?php _e('Buscar pictograma', 'arasaac-canvas'); ?>
                    </label>
                    <input type="text" 
                           id="v18-q" 
                           placeholder="<?php esc_attr_e('Ej: Comer, Colegio, Niño...', 'arasaac-canvas'); ?>"
                           aria-describedby="v18-search-hint">
                    <span id="v18-search-hint" class="sr-only">
                        <?php _e('Introduce palabras clave para buscar pictogramas', 'arasaac-canvas'); ?>
                    </span>
                    <button id="v18-do-search">
                        <?php _e('Buscar', 'arasaac-canvas'); ?>
                    </button>
                </div>

                <!-- NUEVA SECCIÓN: Upload Custom -->
                <div class="v18-upload-section">
                    <div class="v18-divider">
                        <span><?php _e('o sube tu propia imagen', 'arasaac-canvas'); ?></span>
                    </div>
                    <label for="v18-upload-custom" class="v18-upload-label">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="17 8 12 3 7 8"/>
                            <line x1="12" y1="3" x2="12" y2="15"/>
                        </svg>
                        <span><?php _e('Subir Imagen Personalizada', 'arasaac-canvas'); ?></span>
                        <small><?php _e('PNG, JPG o GIF (máx 2MB)', 'arasaac-canvas'); ?></small>
                    </label>
                    <input type="file" 
                           id="v18-upload-custom" 
                           accept="image/*"
                           class="sr-only">
                </div>

                <div id="v18-results" 
                     class="v18-results-grid"
                     role="region"
                     aria-live="polite"
                     aria-atomic="true">
                </div>
            </div>
        </div>
    </div>

    <!-- MODAL DE GUARDADO -->
    <div id="v18-modal-save" 
         class="v18-modal" 
         role="dialog"
         aria-modal="true"
         aria-labelledby="v18-save-title"
         style="display: none;">
        <div class="v18-modal-box mini">
            <div class="v18-modal-body">
                <h2 id="v18-save-title"><?php _e('Guardar Secuencia', 'arasaac-canvas'); ?></h2>
                <label for="v18-title-input" class="sr-only">
                    <?php _e('Título de la secuencia', 'arasaac-canvas'); ?>
                </label>
                <input type="text" 
                       id="v18-title-input" 
                       value="<?php echo esc_attr($title); ?>" 
                       class="v18-input"
                       maxlength="200"
                       required>
                <div class="v18-modal-footer">
                    <button class="v18-btn btn-secondary" data-action="close-save">
                        <?php _e('Cancelar', 'arasaac-canvas'); ?>
                    </button>
                    <button id="v18-final-save" class="v18-btn btn-save">
                        <?php _e('Guardar Ahora', 'arasaac-canvas'); ?>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- MODAL DE EXPORTACIÓN -->
    <div id="v18-modal-export" 
         class="v18-modal" 
         role="dialog"
         aria-modal="true"
         aria-labelledby="v18-export-title"
         style="display: none;">
        <div class="v18-modal-box mini">
            <div class="v18-modal-body">
                <h2 id="v18-export-title"><?php _e('Exportar Secuencia', 'arasaac-canvas'); ?></h2>
                
                <div class="v18-print-orientation">
                    <button class="v18-orientation-btn active" data-orientation="landscape">
                        <div class="v18-orientation-icon">📄</div>
                        <div><?php _e('Horizontal', 'arasaac-canvas'); ?></div>
                        <small style="opacity: 0.7;">4×2 (8 pictos)</small>
                    </button>
                    <button class="v18-orientation-btn" data-orientation="portrait">
                        <div class="v18-orientation-icon">📑</div>
                        <div><?php _e('Vertical', 'arasaac-canvas'); ?></div>
                        <small style="opacity: 0.7;">2×4 (8 pictos)</small>
                    </button>
                </div>
                
                <div class="v18-modal-footer">
                    <button class="v18-btn btn-secondary" data-action="close-export">
                        <?php _e('Cancelar', 'arasaac-canvas'); ?>
                    </button>
                    <button id="v18-export-print" class="v18-btn btn-print">
                        <?php _e('🖨️ Imprimir', 'arasaac-canvas'); ?>
                    </button>
                    <button id="v18-export-image" class="v18-btn btn-export">
                        <?php _e('📤 Descargar PNG', 'arasaac-canvas'); ?>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- TOAST NOTIFICATIONS -->
    <div id="v18-toast" 
         class="v18-toast" 
         role="status" 
         aria-live="polite" 
         aria-atomic="true"
         style="display: none;">
    </div>
</div>