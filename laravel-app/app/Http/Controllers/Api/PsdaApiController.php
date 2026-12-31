<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class PsdaApiController extends Controller
{
    private function bootLegacyConfig(): void
    {
        if (!defined('PSDA_LARAVEL_MODE')) {
            define('PSDA_LARAVEL_MODE', true);
        }
        if (!defined('PSDA_BASE_PATH')) {
            define('PSDA_BASE_PATH', app_path('Legacy'));
        }
        if (!defined('PSDA_DATA_PATH')) {
            define('PSDA_DATA_PATH', storage_path('app/psda'));
        }
        if (!defined('PSDA_UPLOADS_PATH')) {
            define('PSDA_UPLOADS_PATH', public_path('uploads'));
        }

        require_once app_path('Legacy/includes/config.php');
    }

    private function runLegacyEndpoint(string $filename): Response
    {
        $this->bootLegacyConfig();

        if (request()->isMethod('OPTIONS')) {
            return response()->json([], 200);
        }

        try {
            ob_start();
            require app_path('Legacy/api/' . $filename);
            $raw = ob_get_clean();

            $decoded = json_decode((string) $raw, true);
            if (is_array($decoded)) {
                return response()->json($decoded, 200);
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Respons endpoint tidak valid.',
            ], 500);
        } catch (\PsdaJsonResponseException $e) {
            if (ob_get_level() > 0) {
                ob_end_clean();
            }

            return response()->json(
                $e->payload,
                $e->statusCode,
                [],
                JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE
            );
        }
    }

    public function data(Request $request): Response
    {
        $this->bootLegacyConfig();

        // Proteksi anti-down: cegah spam ?force_tma=1 membanjiri request keluar ke server eksternal
        if ($request->isMethod('GET') && $request->query('force_tma') === '1') {
            if (!isAdminLoggedIn() && Cache::has('psda_tma_force_cooldown')) {
                $_GET['force_tma'] = '0';
            } else {
                Cache::put('psda_tma_force_cooldown', true, 30);
            }
        }

        // Caching respons GET publik 15 detik untuk menjaga server tetap stabil saat lonjakan trafik
        if ($request->isMethod('GET') && $request->query('force_tma') !== '1' && !isAdminLoggedIn()) {
            $cached = Cache::get('psda_public_data_response');
            if (is_array($cached)) {
                return response()->json($cached, 200, [], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            }
            $res = $this->runLegacyEndpoint('data.php');
            if ($res instanceof JsonResponse && $res->getStatusCode() === 200) {
                $decoded = json_decode($res->getContent(), true);
                if (is_array($decoded)) {
                    Cache::put('psda_public_data_response', $decoded, 15);
                }
            }
            return $res;
        }

        if ($request->isMethod('POST')) {
            Cache::forget('psda_public_data_response');
        }

        return $this->runLegacyEndpoint('data.php');
    }

    public function auth(Request $request): Response
    {
        return $this->runLegacyEndpoint('auth.php');
    }

    public function pengaduan(Request $request): Response
    {
        return $this->runLegacyEndpoint('pengaduan.php');
    }

    public function upload(Request $request): Response
    {
        return $this->runLegacyEndpoint('upload.php');
    }

    public function lampiran(Request $request): Response
    {
        return $this->runLegacyEndpoint('lampiran.php');
    }
}
