package app.liuguang.chat;

import android.app.*;
import android.os.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.provider.MediaStore;
import android.net.Uri;
import android.security.keystore.*;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.security.KeyStore;
import java.util.*;
import java.util.concurrent.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

public class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private WebView view;
    private final ExecutorService workers=Executors.newCachedThreadPool();
    private final Map<String,HttpURLConnection> calls=new ConcurrentHashMap<>();
    private TextToSpeech speech;
    private boolean ready;
    private String backup;
    private byte[] sharePng;
    private volatile boolean fetching;
    private ValueCallback<Uri[]> picker;
    private SharedPreferences prefs;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs=getSharedPreferences("private",MODE_PRIVATE);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(15,15,16));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(b.left,b.top,b.right,b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        view=new WebView(this);
        frame.addView(view);
        setContentView(frame);
        view.setBackgroundColor(Color.rgb(15,15,16));
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setTextZoom(100);
        android.webkit.CookieManager.getInstance().setAcceptCookie(false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                if(req.hasGesture()&&req.isForMainFrame())external(req.getUrl().toString());
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                String url=r.getUrl().toString();
                if(!url.startsWith(ORIGIN))return null;
                String file=r.getUrl().getPath().substring(1);
                if(file.matches("(engines/|fonts/)?[A-Za-z0-9_-]+\\.[a-z0-9]+")){
                    String ext=file.substring(file.lastIndexOf('.')+1);
                    String mime="js".equals(ext)?"text/javascript":
                        "html".equals(ext)?"text/html":"css".equals(ext)?"text/css":
                        "txt".equals(ext)?"text/plain":"font/"+ext;
                    try{return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,getAssets().open(file));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                String accept=String.join(",",params.getAcceptTypes());
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(accept.contains("image/")?"image/*":"*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(i,1);}catch(Exception e){picker=null;cb.onReceiveValue(null);toast(local("未找到文件选择器","File picker unavailable"));}
                return true;
            }
        });
        view.addJavascriptInterface(new Bridge(),"Mobile");
        view.loadUrl(ORIGIN+"index.html");
        speech=new TextToSpeech(this,status->ready=status==TextToSpeech.SUCCESS);
    }
    private void toast(String msg){runOnUiThread(()->Toast.makeText(this,msg,Toast.LENGTH_SHORT).show());}
    private void external(String url){
        if(!url.startsWith("https://")&&!url.startsWith("http://"))return;
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(Exception e){toast(local("无法打开链接","Cannot open link"));}
    }
    private void emit(String id,String type,String value){
        String script="window.receive?.("+JSONObject.quote(id)+","+JSONObject.quote(type)+","+JSONObject.quote(value)+")";
        runOnUiThread(()->{if(!isDestroyed())view.evaluateJavascript(script,null);});
    }
    private SecretKey secret() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias("api"))return (SecretKey)ks.getKey("api",null);
        KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder("api",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    private String readKey() throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),Base64.NO_WRAP)));
        return new String(c.doFinal(Base64.decode(prefs.getString("key",""),Base64.NO_WRAP)),"UTF-8");
    }
    private volatile boolean english;
    private String local(String zh,String en){return english?en:zh;}
    private final class Bridge {
        @JavascriptInterface public void language(String lang){english="en".equals(lang);}
        @JavascriptInterface public boolean configured(){return prefs.contains("key");}
        @JavascriptInterface public boolean saveKey(String value){
            try{
                if(value.isEmpty())return prefs.edit().clear().commit();
                if(!value.matches("[!-~]{8,256}"))return false;
                Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE,secret());
                String key=Base64.encodeToString(c.doFinal(value.getBytes("UTF-8")),Base64.NO_WRAP);
                return prefs.edit().putString("key",key).putString("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP)).commit();
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public void service(String id,String kind,String payload){
            workers.execute(()->fetchService(id,kind,payload));
        }
        @JavascriptInterface public void share(String text){
            runOnUiThread(()->{
                try{startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),local("分享对话","Share chat")));}
                catch(Exception e){toast(local("未找到可分享的应用","No sharing apps available"));}
            });
        }
        @JavascriptInterface public void saveImage(String value){
            if(value.length()>22000000){toast(local("图片过长，请分组保存","Image too long. Save fewer turns at once."));return;}
            try{byte[] bytes=Base64.decode(value,Base64.DEFAULT);
                runOnUiThread(()->{
                    sharePng=bytes;
                    try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("image/png").putExtra(Intent.EXTRA_TITLE,"SeekWave-"+System.currentTimeMillis()+".png"),5);}
                    catch(Exception e){sharePng=null;toast(local("无法保存图片","Cannot save image"));}
                });
            }catch(Exception e){toast(local("无法生成图片","Cannot generate image"));}
        }
        @JavascriptInterface public synchronized void upgrade(String version,String digest){
            if(fetching||!version.matches("[0-9]+\\.[0-9]+\\.[0-9]+")||!digest.matches("[a-fA-F0-9]{64}"))return;
            fetching=true;
            workers.execute(()->downloadUpdate(version,digest));
        }
        @JavascriptInterface public void chat(String id,String payload){
            workers.execute(()->stream(id,payload));
        }
        @JavascriptInterface public void stop(String id){
            HttpURLConnection c=calls.remove(id);
            if(c!=null)workers.execute(c::disconnect);
        }
        @JavascriptInterface public void open(String url){runOnUiThread(()->external(url));}
        @JavascriptInterface public void copy(String text){runOnUiThread(()->{
            ((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText(local("回答","Reply"),text));
        });}
        @JavascriptInterface public void camera(){runOnUiThread(()->{
            try{startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE),4);}
            catch(Exception e){toast(local("相机不可用，请从相册选择","Camera unavailable. Choose a photo instead."));}
        });}
        @JavascriptInterface public void listen(){runOnUiThread(()->{
            try{startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE,english?"en-US":"zh-CN")
                .putExtra(RecognizerIntent.EXTRA_PROMPT,local("请说话","Speak now")),2);}
            catch(Exception e){toast(local("系统语音识别不可用，可使用输入法语音","Voice recognition unavailable. Try keyboard dictation."));}
        });}
        @JavascriptInterface public void speak(String text){runOnUiThread(()->{
            if(!ready){if(!text.isEmpty())toast(local("系统朗读不可用","Read aloud unavailable"));return;}
            speech.stop();
            for(int i=0;i<text.length();i+=3000)
                speech.speak(text.substring(i,Math.min(text.length(),i+3000)),TextToSpeech.QUEUE_ADD,null,"reply"+i);
        });}
        @JavascriptInterface public void exportData(String json){runOnUiThread(()->{
            backup=json;
            try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE,"SeekWave-"+System.currentTimeMillis()+".json"),3);}
            catch(Exception e){backup=null;toast(local("无法选择保存位置","Cannot choose a save location"));}
        });}
    }
    private void fetchService(String id,String kind,String payload){
        boolean updates="updates".equals(kind),search="search".equals(kind),fetch="fetch".equals(kind);
        if(!updates&&!search&&!fetch&&!"balance".equals(kind))return;
        String endpoint=updates?"https://api.github.com/repos/HWX-Xuan/SeekWave-Chat/releases?per_page=8":
            "https://api.deepseek.com/"+(search?"v1/tools/search":fetch?"v1/tools/fetch":"user/balance");
        HttpURLConnection c=null;
        try{
            c=(HttpURLConnection)new URL(endpoint).openConnection();
            calls.put(id,c);
            c.setConnectTimeout(12000);c.setReadTimeout(30000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","SeekWave-Android");
            if(!updates)c.setRequestProperty("Authorization","Bearer "+readKey());
            if(search||fetch){
                c.setRequestProperty("Content-Type","application/json");
                c.setDoOutput(true);
                try(OutputStream o=c.getOutputStream()){o.write(payload.getBytes("UTF-8"));}
            }
            int code=c.getResponseCode();
            if(code!=200){emit(id,"error",String.valueOf(code));return;}
            try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] block=new byte[8192];int n;
                while((n=in.read(block))!=-1){
                    if(buf.size()+n>4000000)throw new IOException();
                    buf.write(block,0,n);
                }
                emit(id,"result",buf.toString("UTF-8"));
            }
        }catch(Exception e){emit(id,"error","network");}
        finally{calls.remove(id);if(c!=null)c.disconnect();}
    }
    private void downloadUpdate(String version,String digest){
        HttpURLConnection c=null;
        try{
            String path="https://github.com/HWX-Xuan/SeekWave-Chat/releases/download/v"+version+"/SeekWave-Chat-v"+version+".apk";
            c=(HttpURLConnection)new URL(path).openConnection();
            c.setConnectTimeout(18000);c.setReadTimeout(45000);
            if(c.getResponseCode()!=200)throw new IOException();
            File apk=new File(getCacheDir(),"update.apk");
            java.security.MessageDigest sha=java.security.MessageDigest.getInstance("SHA-256");
            try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(apk)){
                byte[] block=new byte[32768];int n,total=0;
                while((n=in.read(block))!=-1){
                    if((total+=n)>50000000)throw new IOException();
                    sha.update(block,0,n);out.write(block,0,n);
                }
            }
            if(!digest.equalsIgnoreCase(String.format(Locale.ROOT,"%064x",new java.math.BigInteger(1,sha.digest()))))throw new IOException();
            android.content.pm.PackageManager pm=getPackageManager();
            android.content.pm.PackageInfo info=pm.getPackageArchiveInfo(apk.getAbsolutePath(),android.content.pm.PackageManager.GET_SIGNATURES);
            android.content.pm.PackageInfo mine=pm.getPackageInfo(getPackageName(),android.content.pm.PackageManager.GET_SIGNATURES);
            if(info==null||!getPackageName().equals(info.packageName)||info.versionCode<=mine.versionCode||
                    !version.equals(info.versionName)||!Arrays.equals(info.signatures,mine.signatures))throw new IOException();
            runOnUiThread(()->{
                try{
                    Intent i=new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse("content://app.liuguang.chat.updates/update.apk"),"application/vnd.android.package-archive");
                    startActivity(i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                }catch(Exception e){toast(local("请在 GitHub 发布页下载更新","Download the update from GitHub Releases"));}
            });
        }catch(Exception e){toast(local("更新下载或校验失败，请在设置中重试","Download or verification failed. Retry in Settings."));}
        finally{if(c!=null)c.disconnect();fetching=false;}
    }
    public static class UpdateFile extends ContentProvider {
        public boolean onCreate(){return true;}
        public String getType(Uri u){return "application/vnd.android.package-archive";}
        public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
        public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
        public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
        public android.database.Cursor query(Uri u,String[] projection,String s,String[] a,String sort){
            android.database.MatrixCursor rows=new android.database.MatrixCursor(new String[]{"_display_name","_size"});
            rows.addRow(new Object[]{"SeekWave.apk",new File(getContext().getCacheDir(),"update.apk").length()});
            return rows;
        }
        public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
            if(!"r".equals(mode)||!"/update.apk".equals(uri.getPath()))throw new FileNotFoundException();
            return ParcelFileDescriptor.open(new File(getContext().getCacheDir(),"update.apk"),ParcelFileDescriptor.MODE_READ_ONLY);
        }
    }
    private void stream(String id,String payload){
        HttpURLConnection c=null;
        try{
            String key;
            try{key=readKey();}catch(Exception e){emit(id,"error","401");return;}
            c=(HttpURLConnection)new URL("https://api.deepseek.com/chat/completions").openConnection();
            calls.put(id,c);
            c.setConnectTimeout(20000); c.setReadTimeout(180000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Authorization","Bearer "+key);
            c.setRequestProperty("Content-Type","application/json");
            c.setRequestProperty("Accept","text/event-stream");
            byte[] data=payload.getBytes("UTF-8");
            c.setFixedLengthStreamingMode(data.length);
            try(OutputStream os=c.getOutputStream()){os.write(data);}
            int status=c.getResponseCode();
            if(status!=200){emit(id,"error",String.valueOf(status));return;}
            try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
                String line;
                while(calls.containsKey(id)&&(line=reader.readLine())!=null){
                    if(!line.startsWith("data:"))continue;
                    emit(id,"line",line);
                    if(line.substring(5).trim().equals("[DONE]"))return;
                }
            }
            emit(id,"error","interrupted");
        }catch(Exception e){emit(id,"error","network");}
        finally{calls.remove(id);if(c!=null)c.disconnect();}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        boolean ok=result==RESULT_OK&&data!=null;
        if(code==1&&picker!=null){
            Uri uri=ok?data.getData():null;
            java.util.ArrayList<Uri> picks=new java.util.ArrayList<>();
            android.content.ClipData list=ok?data.getClipData():null;
            if(list!=null){
                for(int k=0;k<list.getItemCount();k++){
                    Uri item=list.getItemAt(k).getUri();
                    if(item!=null&&"content".equals(item.getScheme()))picks.add(item);
                }
            }else if(uri!=null&&"content".equals(uri.getScheme()))picks.add(uri);
            picker.onReceiveValue(picks.isEmpty()?null:picks.toArray(new Uri[0]));
            picker=null;
        }else if(code==2&&ok){
            ArrayList<String> res=data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if(res!=null&&!res.isEmpty())emit("","voice",res.get(0));
        }else if(code==4&&ok){
            Bitmap bitmap=data.getParcelableExtra("data");
            if(bitmap!=null){
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.JPEG,92,out);
                emit("","photo","data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));
                toast(local("已添加拍照预览，细节识别建议从相册选原图","Camera preview added. Choose the original photo for more detail."));
            }else toast(local("未收到照片，请从相册选择","No photo received. Try the photo picker."));
        }else if(code==5){
            byte[] png=sharePng;sharePng=null;
            if(ok&&png!=null)workers.execute(()->{
                try(OutputStream o=getContentResolver().openOutputStream(data.getData(),"wt")){
                    o.write(png);toast(local("图片已保存","Image saved"));
                }catch(Exception e){toast(local("图片保存失败","Could not save image"));}
            });
        }else if(code==3){
            String saved=backup;backup=null;
            if(ok&&saved!=null)workers.execute(()->{
                try(OutputStream o=getContentResolver().openOutputStream(data.getData(),"wt")){
                    o.write(saved.getBytes("UTF-8"));toast(local("备份已保存","Backup saved"));
                }catch(Exception e){toast(local("备份写入失败","Could not save backup"));}
            });
        }
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.goBack?.()",value->{if(!"true".equals(value))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){
        for(HttpURLConnection c:calls.values())workers.execute(c::disconnect);
        workers.shutdownNow();
        if(speech!=null)speech.shutdown();
        view.destroy();
        super.onDestroy();
    }
}
