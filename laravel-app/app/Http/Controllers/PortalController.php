<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class PortalController extends Controller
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

    public function index(): View
    {
        $this->bootLegacyConfig();

        $siteData = readJsonFile(DATA_FILE, []);
        $hero = $siteData['hero'] ?? [
            'badge' => 'Pemerintah Provinsi Jawa Barat',
            'tagline' => "UPTD PSDA W.S CILIWUNG CISADANE\nDinas Sumber Daya Air Provinsi Jawa Barat",
            'deskripsi' => 'UPTD PSDA Wilayah Sungai Ciliwung-Cisadane bertugas menyelenggarakan pemantauan tinggi muka air, operasi & pemeliharaan prasarana jaringan irigasi, serta perlindungan kawasan sungai.',
        ];

        return view('index', [
            'siteData' => $siteData,
            'hero' => $hero,
        ]);
    }

    public function admin(): View
    {
        $this->bootLegacyConfig();

        return view('admin', [
            'isPhpLoggedIn' => isAdminLoggedIn(),
            'csrfToken' => getCsrfToken(),
        ]);
    }
}
