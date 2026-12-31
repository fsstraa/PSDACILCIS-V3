<?php

use App\Http\Controllers\Api\PsdaApiController;
use App\Http\Controllers\PortalController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

$registerApiRoutes = static function (): void {
    Route::match(['GET', 'OPTIONS'], '/api/data', [PsdaApiController::class, 'data'])->middleware('throttle:api-read');
    Route::match(['GET', 'OPTIONS'], '/api/data.php', [PsdaApiController::class, 'data'])->middleware('throttle:api-read');
    Route::post('/api/data', [PsdaApiController::class, 'data'])->middleware('throttle:api-write');
    Route::post('/api/data.php', [PsdaApiController::class, 'data'])->middleware('throttle:api-write');

    Route::match(['GET', 'OPTIONS'], '/api/auth', [PsdaApiController::class, 'auth'])->middleware('throttle:api-read');
    Route::match(['GET', 'OPTIONS'], '/api/auth.php', [PsdaApiController::class, 'auth'])->middleware('throttle:api-read');
    Route::post('/api/auth', [PsdaApiController::class, 'auth'])->middleware('throttle:api-auth');
    Route::post('/api/auth.php', [PsdaApiController::class, 'auth'])->middleware('throttle:api-auth');

    Route::match(['GET', 'POST', 'OPTIONS'], '/api/pengaduan', [PsdaApiController::class, 'pengaduan'])->middleware('throttle:api-write');
    Route::match(['GET', 'POST', 'OPTIONS'], '/api/pengaduan.php', [PsdaApiController::class, 'pengaduan'])->middleware('throttle:api-write');

    Route::match(['POST', 'OPTIONS'], '/api/upload', [PsdaApiController::class, 'upload'])->middleware('throttle:api-write');
    Route::match(['POST', 'OPTIONS'], '/api/upload.php', [PsdaApiController::class, 'upload'])->middleware('throttle:api-write');

    Route::get('/api/lampiran', [PsdaApiController::class, 'lampiran'])->middleware('throttle:api-read');
    Route::get('/api/lampiran.php', [PsdaApiController::class, 'lampiran'])->middleware('throttle:api-read');
};

// 1. Subdomain Khusus Portal Admin CMS (e.g. admin.localhost atau admin.psda-cilcis.go.id)
$adminDomain = trim((string) config('app.admin_domain', ''));
if ($adminDomain !== '') {
    Route::domain($adminDomain)->group(function () use ($registerApiRoutes): void {
        Route::get('/', [PortalController::class, 'admin'])->name('admin.subdomain.index');
        Route::get('/admin', [PortalController::class, 'admin']);
        Route::get('/admin.php', [PortalController::class, 'admin']);
        $registerApiRoutes();
    });
}

// Fallback otomatis untuk subdomain berawalan "admin." (mis. admin.domain-anda.go.id)
Route::domain('admin.{anyDomain}')
    ->where(['anyDomain' => '.*'])
    ->group(function () use ($registerApiRoutes): void {
        Route::get('/', [PortalController::class, 'admin'])->name('admin.wildcard.index');
        Route::get('/admin', [PortalController::class, 'admin']);
        Route::get('/admin.php', [PortalController::class, 'admin']);
        $registerApiRoutes();
    });

// 2. Domain Utama Portal Publik
Route::get('/', [PortalController::class, 'index'])->name('portal.index');
Route::get('/index.php', [PortalController::class, 'index']);

Route::get('/admin', function (Request $request) use ($adminDomain) {
    if ($adminDomain !== '' && strcasecmp($request->getHost(), $adminDomain) !== 0) {
        $port = $request->getPort();
        $portSuffix = ($port && !in_array($port, [80, 443], true)) ? ':' . $port : '';
        return redirect()->away($request->getScheme() . '://' . $adminDomain . $portSuffix . '/');
    }
    return app(PortalController::class)->admin();
})->name('portal.admin');

Route::get('/admin.php', function (Request $request) use ($adminDomain) {
    if ($adminDomain !== '' && strcasecmp($request->getHost(), $adminDomain) !== 0) {
        $port = $request->getPort();
        $portSuffix = ($port && !in_array($port, [80, 443], true)) ? ':' . $port : '';
        return redirect()->away($request->getScheme() . '://' . $adminDomain . $portSuffix . '/');
    }
    return app(PortalController::class)->admin();
});

$registerApiRoutes();
