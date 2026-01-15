<?php
/**
 * Plugin Name: Arasaac Canvas Studio PRO v18.0
 * Description: Motor profesional con arquitectura modular, seguridad reforzada y accesibilidad WCAG 2.1 AA
 * Version: 18.0.0
 * Author: Experto Senior MCP
 * Text Domain: arasaac-canvas
 * Requires PHP: 7.4
 */

if (!defined('ABSPATH')) exit;

/**
 * Clase principal del plugin
 */
class Arasaac_Canvas_Studio {
    
    private static $instance = null;
    const VERSION = '18.0.0';
    const MIN_CAPABILITY = 'edit_posts';
    
    public static function get_instance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }
    
    private function __construct() {
        add_action('init', [$this, 'register_post_type']);
        add_action('rest_api_init', [$this, 'register_api_routes']);
        add_action('wp_enqueue_scripts', [$this, 'enqueue_assets']);
        add_shortcode('arasaac_canvas', [$this, 'render_canvas']);
    }
    
    /**
     * Registra el Custom Post Type
     */
    public function register_post_type() {
        if (post_type_exists('situacion_arasaac')) {
            return;
        }
        
        register_post_type('situacion_arasaac', [
            'labels' => [
                'name' => __('Secuencias Arasaac', 'arasaac-canvas'),
                'singular_name' => __('Secuencia', 'arasaac-canvas'),
                'add_new' => __('Añadir Nueva', 'arasaac-canvas'),
                'edit_item' => __('Editar Secuencia', 'arasaac-canvas'),
            ],
            'public' => true,
            'show_in_rest' => true,
            'supports' => ['title', 'custom-fields'],
            'menu_icon' => 'dashicons-art',
            'capability_type' => 'post',
            'has_archive' => true,
            'rewrite' => ['slug' => 'secuencias-arasaac'],
        ]);
    }
    
    /**
     * Registra rutas de API REST
     */
    public function register_api_routes() {
        register_rest_route('arasaac/v1', '/save-canvas', [
            'methods' => 'POST',
            'callback' => [$this, 'save_canvas'],
            'permission_callback' => [$this, 'check_permissions'],
            'args' => $this->get_save_args_schema(),
        ]);
    }
    
    /**
     * Schema de validación para la API
     */
    private function get_save_args_schema() {
        return [
            'post_id' => [
                'required' => false,
                'type' => 'integer',
                'validate_callback' => function($param) {
                    return is_numeric($param) && $param >= 0;
                }
            ],
            'title' => [
                'required' => true,
                'type' => 'string',
                'sanitize_callback' => 'sanitize_text_field',
                'validate_callback' => function($param) {
                    return !empty(trim($param)) && strlen($param) <= 200;
                }
            ],
            'pictogram_data' => [
                'required' => true,
                'type' => 'array',
                'validate_callback' => [$this, 'validate_pictogram_data'],
            ],
        ];
    }
    
    /**
     * Valida datos de pictogramas
     */
    public function validate_pictogram_data($data) {
        if (!is_array($data)) {
            return false;
        }
        
        $allowed_skins = ['white', 'black', 'assian', 'mulatto', 'aztec'];
        $allowed_hairs = ['brown', 'blonde', 'red', 'black', 'gray', 'darkGray', 'darkBrown'];
        $allowed_tenses = ['present', 'past', 'future'];
        
        foreach ($data as $item) {
            // Validar ID: puede ser numérico (Arasaac) o data:image (custom)
            if (!isset($item['id'])) {
                return false;
            }
            
            $is_custom = isset($item['isCustom']) && $item['isCustom'] === true;
            
            if (!$is_custom) {
                // ID de Arasaac debe ser numérico
                if (!is_numeric($item['id'])) {
                    return false;
                }
            } else {
                // Custom debe ser data URL válida
                if (!is_string($item['id']) || strpos($item['id'], 'data:image/') !== 0) {
                    return false;
                }
                // Limitar tamaño de data URL (aprox 2MB en base64)
                if (strlen($item['id']) > 3000000) {
                    return false;
                }
            }
            
            if (!isset($item['label']) || strlen($item['label']) > 100) {
                return false;
            }
            
            // Validar keyword (opcional por retrocompatibilidad)
            if (isset($item['keyword'])) {
                if (!is_string($item['keyword']) || strlen($item['keyword']) > 100) {
                    return false;
                }
            }
            
            if (isset($item['settings'])) {
                $s = $item['settings'];
                
                if (isset($s['skin']) && !in_array($s['skin'], $allowed_skins)) {
                    return false;
                }
                
                if (isset($s['hair']) && !in_array($s['hair'], $allowed_hairs)) {
                    return false;
                }
                
                if (isset($s['tense']) && !in_array($s['tense'], $allowed_tenses)) {
                    return false;
                }
                
                if (isset($s['color']) && !preg_match('/^#[0-9A-F]{6}$/i', $s['color'])) {
                    return false;
                }
            }
        }
        
        return true;
    }
    
    /**
     * Verifica permisos
     */
    public function check_permissions() {
        return current_user_can(self::MIN_CAPABILITY);
    }
    
    /**
     * Guarda canvas via API
     */
    public function save_canvas($request) {
        $params = $request->get_params();
        $post_id = isset($params['post_id']) ? intval($params['post_id']) : 0;
        
        $post_data = [
            'post_title' => $params['title'],
            'post_status' => 'publish',
            'post_type' => 'situacion_arasaac',
        ];
        
        if ($post_id > 0 && get_post($post_id)) {
            $post_data['ID'] = $post_id;
            $result = wp_update_post($post_data, true);
        } else {
            $result = wp_insert_post($post_data, true);
        }
        
        if (is_wp_error($result)) {
            return new WP_REST_Response([
                'success' => false,
                'message' => $result->get_error_message()
            ], 400);
        }
        
        update_post_meta($result, '_arasaac_multi_data', $params['pictogram_data']);
        update_post_meta($result, '_arasaac_version', self::VERSION);
        
        return new WP_REST_Response([
            'success' => true,
            'post_id' => $result,
            'url' => get_permalink($result),
        ], 200);
    }
    
    /**
     * Encola assets
     */
    public function enqueue_assets() {
        if (!is_singular('situacion_arasaac') && !is_page()) {
            return;
        }
        
        wp_enqueue_script(
            'sortablejs',
            'https://cdn.jsdelivr.net/npm/sortablejs@1.15.0/Sortable.min.js',
            [],
            '1.15.0',
            true
        );
        
        wp_enqueue_style(
            'arasaac-canvas-styles',
            plugins_url('assets/css/arasaac-canvas.css', __FILE__),
            [],
            self::VERSION
        );
        
        wp_enqueue_script(
            'arasaac-canvas-app',
            plugins_url('assets/js/arasaac-canvas-app.js', __FILE__),
            ['sortablejs'],
            self::VERSION,
            true
        );
        
        wp_localize_script('arasaac-canvas-app', 'arasaacConfig', [
            'nonce' => wp_create_nonce('wp_rest'),
            'apiUrl' => rest_url('arasaac/v1/save-canvas'),
            'i18n' => [
                'searching' => __('Buscando...', 'arasaac-canvas'),
                'noResults' => __('No se encontraron resultados', 'arasaac-canvas'),
                'saveSuccess' => __('Guardado correctamente', 'arasaac-canvas'),
                'saveError' => __('Error al guardar', 'arasaac-canvas'),
                'confirmDelete' => __('¿Eliminar este pictograma?', 'arasaac-canvas'),
            ]
        ]);
    }
    
    /**
     * Renderiza el shortcode
     */
    public function render_canvas($atts) {
        $post_id = get_the_ID();
        $data = [];
        $title = '';
        
        if (get_post_type($post_id) === 'situacion_arasaac') {
            $meta = get_post_meta($post_id, '_arasaac_multi_data', true);
            $data = $meta ? $meta : [];
            $title = get_the_title();
        }
        
        ob_start();
        include plugin_dir_path(__FILE__) . 'templates/canvas-template.php';
        return ob_get_clean();
    }
}

// Inicializar plugin
Arasaac_Canvas_Studio::get_instance();

/**
 * Template parcial (crear archivo templates/canvas-template.php)
 */
function arasaac_render_template($post_id, $title, $data) {
    ?>
    <div id="v18-app" 
         data-existing='<?php echo esc_attr(wp_json_encode($data)); ?>' 
         data-postid='<?php echo esc_attr($post_id); ?>'
         role="application"
         aria-label="<?php esc_attr_e('Editor de Secuencias Arasaac', 'arasaac-canvas'); ?>">
        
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
            </nav>
        </div>

        <div id="v18-print-zone" 
             class="v18-grid" 
             role="list"
             aria-label="<?php esc_attr_e('Secuencia de pictogramas', 'arasaac-canvas'); ?>">
        </div>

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
                    <div id="v18-results" 
                         class="v18-results-grid"
                         role="region"
                         aria-live="polite"
                         aria-atomic="true">
                    </div>
                </div>
            </div>
        </div>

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

        <div id="v18-toast" 
             class="v18-toast" 
             role="status" 
             aria-live="polite" 
             aria-atomic="true"
             style="display: none;">
        </div>
    </div>
    <?php
}