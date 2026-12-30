<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    private function runLegacyEndpoint(string $filename): JsonResponse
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

    public function data(Request $request): JsonResponse
    {
        return $this->runLegacyEndpoint('data.php');
    }

    public function auth(Request $request): JsonResponse
    {
        return $this->runLegacyEndpoint('auth.php');
    }

    public function pengaduan(Request $request): JsonResponse
    {
        return $this->runLegacyEndpoint('pengaduan.php');
    }

    public function upload(Request $request): JsonResponse
    {
        return $this->runLegacyEndpoint('upload.php');
    }
}
