// ফোনের খোলার মতো অ্যাপগুলোর নাম আর আইকন JSON করে দেয়। ফোনের ভেতরে চলে (volume-helper.pyw পাঠায়), কিছু ইনস্টল হয় না।
// phone-apps.jar এটা থেকেই বানানো: javac --release 8 -cp android.jar phone-apps.java, তারপর d8 --min-api 26 দিয়ে jar
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Looper;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

class PhoneApps {
    static final int SIZE = 112;

    public static void main(String[] args) throws Exception {
        Looper.prepareMainLooper();
        // সাধারণ অ্যাপ ছাড়া Context পেতে ভেতরের ActivityThread লাগে; SDK-তে নেই, তাই নাম ধরে ডাকি
        Class<?> thread = Class.forName("android.app.ActivityThread");
        Object system = thread.getMethod("systemMain").invoke(null);
        PackageManager phone = ((Context) thread.getMethod("getSystemContext").invoke(system)).getPackageManager();
        JSONArray apps = new JSONArray();
        Set<String> seen = new HashSet<>();
        for (ResolveInfo found : phone.queryIntentActivities(new Intent("android.intent.action.MAIN").addCategory("android.intent.category.LAUNCHER"), 0)) {
            String id = found.activityInfo.packageName;
            if (!seen.add(id)) continue; // এক অ্যাপের দুইটা দরজা থাকলেও একবার
            JSONObject app = new JSONObject().put("id", id).put("name", found.loadLabel(phone).toString());
            try {
                app.put("icon", picture(found.loadIcon(phone)));
            } catch (Throwable why) { // একটা আইকন খারাপ হলে বাকিগুলো যেন আসে; সাইট নামের প্রথম অক্ষর দেখায়
            }
            apps.put(app);
        }
        System.out.println(apps);
        System.out.flush();
        System.exit(0); // systemMain কিছু thread চালু রাখে
    }

    static String picture(Drawable icon) {
        Bitmap bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        icon.setBounds(0, 0, SIZE, SIZE);
        icon.draw(new Canvas(bitmap));
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes);
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
    }
}
