package com.yumnela.raktiva;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.ImageView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.io.File;

public class MainActivity extends BridgeActivity {

    private ValueCallback<Uri[]> pendingFiles;
    private File pendingPhoto;
    private Uri pendingPhotoUri;
    private ActivityResultLauncher<Intent> cameraLauncher;
    private ActivityResultLauncher<Intent> galleryLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);

        // Remove NID photos left over from an earlier session.
        if (savedInstanceState == null) {
            deleteCapturedPhotos();
        }

        cameraLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                boolean ok = result.getResultCode() == Activity.RESULT_OK
                    && pendingPhoto != null && pendingPhoto.length() > 0;
                finishPicking(ok ? new Uri[] { pendingPhotoUri } : null);
            });

        galleryLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> finishPicking(android.webkit.WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData())));

        setupSystemBars();

        if (savedInstanceState == null && getBridge() != null) {
            showOpeningScreen();
        }

        if (getBridge() != null) {
            getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                 FileChooserParams params) {
                    for (String type : params.getAcceptTypes()) {
                        if (type.startsWith("image/")) {
                            askImageSource(callback);
                            return true;
                        }
                    }
                    return super.onShowFileChooser(view, callback, params);
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        if (isFinishing()) {
            deleteCapturedPhotos();
        }
        super.onDestroy();
    }

    /** Full-screen opening picture, shown until the website has loaded (1.5 to 6 seconds). */
    private void showOpeningScreen() {
        final ViewGroup screen = (ViewGroup) getWindow().getDecorView();
        final ImageView picture = new ImageView(this);
        picture.setImageResource(R.drawable.splash_full);
        picture.setScaleType(ImageView.ScaleType.CENTER_CROP);
        picture.setClickable(true);
        screen.addView(picture, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        final long start = SystemClock.elapsedRealtime();
        final Handler handler = new Handler(Looper.getMainLooper());
        handler.post(new Runnable() {
            @Override
            public void run() {
                long shown = SystemClock.elapsedRealtime() - start;
                boolean loaded = getBridge().getWebView().getProgress() >= 100;
                if ((loaded && shown >= 1500) || shown >= 6000) {
                    setDarkBarIcons(false);
                    picture.animate().alpha(0f).setDuration(300)
                        .withEndAction(() -> screen.removeView(picture));
                } else {
                    setDarkBarIcons(true);
                    handler.postDelayed(this, 100);
                }
            }
        });
    }

    /** Dark icons on the light opening picture, white icons on the navy app bars. */
    private void setDarkBarIcons(boolean dark) {
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(dark);
        controller.setAppearanceLightNavigationBars(dark);
    }

    /** Navy status/navigation bars, and keep the page clear of the bars and the keyboard. */
    private void setupSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        View root = findViewById(android.R.id.content);
        root.setBackgroundColor(Color.parseColor("#0b1b3a"));

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(false);

        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets keyboard = insets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);
    }

    private void askImageSource(ValueCallback<Uri[]> callback) {
        finishPicking(null);
        pendingFiles = callback;
        String[] options = { "ক্যামেরা (Camera)", "গ্যালারি (Gallery)" };
        new AlertDialog.Builder(this)
            .setTitle("ছবি দিন / Add photo")
            .setItems(options, (dialog, which) -> {
                if (which == 0) {
                    openCamera();
                } else {
                    openGallery();
                }
            })
            .setOnCancelListener(dialog -> finishPicking(null))
            .show();
    }

    private void openCamera() {
        try {
            File folder = captureFolder();
            if (!folder.exists() && !folder.mkdirs()) {
                throw new IllegalStateException("Cannot create photo folder");
            }
            pendingPhoto = File.createTempFile("photo_", ".jpg", folder);
            pendingPhotoUri = FileProvider.getUriForFile(
                this, getPackageName() + ".fileprovider", pendingPhoto);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, pendingPhotoUri);
            intent.setClipData(ClipData.newRawUri("photo", pendingPhotoUri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            cameraLauncher.launch(intent);
        } catch (Exception e) {
            Toast.makeText(this, "ক্যামেরা খোলা যায়নি। গ্যালারি ব্যবহার করুন।", Toast.LENGTH_LONG).show();
            finishPicking(null);
        }
    }

    private void openGallery() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");
        try {
            galleryLauncher.launch(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "গ্যালারি খোলা যায়নি।", Toast.LENGTH_LONG).show();
            finishPicking(null);
        }
    }

    /** The web page must always get an answer, otherwise the file button stops working. */
    private void finishPicking(Uri[] files) {
        if (pendingFiles != null) {
            pendingFiles.onReceiveValue(files);
            pendingFiles = null;
        }
    }

    private File captureFolder() {
        return new File(getCacheDir(), "nid-capture");
    }

    private void deleteCapturedPhotos() {
        File[] files = captureFolder().listFiles();
        if (files != null) {
            for (File file : files) {
                //noinspection ResultOfMethodCallIgnored
                file.delete();
            }
        }
    }
}
