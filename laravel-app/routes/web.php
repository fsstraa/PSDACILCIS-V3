<?php

use App\Http\Controllers\Api\PsdaApiController;
use App\Http\Controllers\PortalController;
use Illuminate\Support\Facades\Route;

// Halaman Utama Portal Publik & Panel Admin CMS
Route::get('/', [PortalController::class, 'index'])->name('portal.index');
Route::get('/index.php', [PortalController::class, 'index']);
Route::get('/admin', [PortalController::class, 'admin'])->name('portal.admin');
Route::get('/admin.php', [PortalController::class, 'admin']);

// Endpoint REST API (mendukung route bersih maupun path .php agar kompatibel dengan JS existing)
Route::match(['GET', 'POST', 'OPTIONS'], '/api/data', [PsdaApiController::class, 'data']);
Route::match(['GET', 'POST', 'OPTIONS'], '/api/data.php', [PsdaApiController::class, 'data']);

Route::match(['GET', 'POST', 'OPTIONS'], '/api/auth', [PsdaApiController::class, 'auth']);
Route::match(['GET', 'POST', 'OPTIONS'], '/api/auth.php', [PsdaApiController::class, 'auth']);

Route::match(['GET', 'POST', 'OPTIONS'], '/api/pengaduan', [PsdaApiController::class, 'pengaduan']);
Route::match(['GET', 'POST', 'OPTIONS'], '/api/pengaduan.php', [PsdaApiController::class, 'pengaduan']);

Route::match(['POST', 'OPTIONS'], '/api/upload', [PsdaApiController::class, 'upload']);
Route::match(['POST', 'OPTIONS'], '/api/upload.php', [PsdaApiController::class, 'upload']);
