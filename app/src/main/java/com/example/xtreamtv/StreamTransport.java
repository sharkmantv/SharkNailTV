package com.example.xtreamtv;

import android.content.Context;
import android.os.Build;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.HttpEngineDataSource;
import androidx.media3.datasource.cronet.CronetDataSource;
import androidx.media3.datasource.cronet.CronetUtil;
import org.chromium.net.CronetEngine;

@androidx.annotation.OptIn(markerClass=androidx.media3.common.util.UnstableApi.class)
final class StreamTransport {
 static volatile DataSource.Factory cronet,platform;
 static volatile String cronetStatus="Not initialized",platformStatus="Not initialized";
 static synchronized void prepare(Context context,String selection){
  final Context app=context.getApplicationContext();
  if("Cronet".equals(selection)&&cronet==null&&!cronetStatus.equals("Preparing")){
   cronetStatus="Preparing";
   new Thread(()->{try{
    CronetEngine engine=CronetUtil.buildCronetEngine(app);
    if(engine==null){cronetStatus="Unavailable";return;}
    cronet=new CronetDataSource.Factory(engine,Runnable::run).setConnectionTimeoutMs(8000).setReadTimeoutMs(15000);
    cronetStatus="Ready";
   }catch(RuntimeException|LinkageError failure){cronetStatus="Unavailable";}},"shark-cronet-init").start();
  }
  if("HttpEngine".equals(selection)&&platform==null&&!platformStatus.equals("Preparing")){
   if(Build.VERSION.SDK_INT<34){platformStatus="Requires Android 14";return;}
   platformStatus="Preparing";
   new Thread(()->{try{platform=PlatformApi.create(app);platformStatus="Ready";}catch(RuntimeException|LinkageError failure){platformStatus="Unavailable";}},"shark-httpengine-init").start();
  }
 }
 @androidx.annotation.RequiresApi(34)
 static final class PlatformApi {
  static DataSource.Factory create(Context app){
   android.net.http.HttpEngine engine=new android.net.http.HttpEngine.Builder(app).setEnableHttp2(true).setEnableQuic(true).build();
   return new HttpEngineDataSource.Factory(engine,Runnable::run).setConnectionTimeoutMs(8000).setReadTimeoutMs(15000);
  }
 }
 static DataSource.Factory ready(String selection){return "Cronet".equals(selection)?cronet:"HttpEngine".equals(selection)?platform:null;}
 static String status(String selection){return "Cronet".equals(selection)?cronetStatus:"HttpEngine".equals(selection)?platformStatus:"Ready";}
}
