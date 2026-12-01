package com.example.xtreamtv;

/** Pure policy decisions for bounded live-stream recovery. */
final class PlaybackRecoveryPolicy {
 private PlaybackRecoveryPolicy(){}

 static int sdrPathForRetry(boolean forceSdr){return forceSdr?0:-1;}

 static boolean isNetworkFailure(int errorCode){
  return errorCode==2001||errorCode==2002; // Media3 connection failed / timed out.
 }

 static String nextTransport(String active,String configured,boolean cronetReady,boolean httpEngineReady){
  if("Cronet".equals(active)||"HttpEngine".equals(active))return "OkHttp";
  if("OkHttp".equals(active)){
   if("Cronet".equals(configured)&&cronetReady)return "Cronet";
   if("HttpEngine".equals(configured)&&httpEngineReady)return "HttpEngine";
  }
  return null;
 }

 static String defaultLiveFormat(String saved){return "ts".equalsIgnoreCase(saved)?"ts":"m3u8";}

 static String liveFormatForRequest(String selection,String override){
  if("ts".equalsIgnoreCase(override)||"m3u8".equalsIgnoreCase(override))return override.toLowerCase(java.util.Locale.ROOT);
  return "ts".equalsIgnoreCase(selection)?"ts":"m3u8";
 }

 static String alternateLiveFormat(String current){
  if("m3u8".equalsIgnoreCase(current))return "ts";
  if("ts".equalsIgnoreCase(current))return "m3u8";
  return null;
 }

 static boolean shouldTryFormatFallback(boolean parserFailure,int httpStatus){
  // Do not treat 401/403/404/5xx as format failures. 415 means the server rejected
  // the requested media representation; parser errors indicate a bad playlist/container.
  return parserFailure||httpStatus==415;
 }

 static boolean canRetryNetwork(boolean playbackVisible,boolean stockEngine,boolean playing,int attempts,String alternative){
  return playbackVisible&&!stockEngine&&playing&&attempts<1&&alternative!=null&&!alternative.isEmpty();
 }

 static boolean canRetryFormat(boolean live,boolean playing,int attempts,String alternative){
  return live&&playing&&attempts<1&&alternative!=null&&!alternative.isEmpty();
 }
}
