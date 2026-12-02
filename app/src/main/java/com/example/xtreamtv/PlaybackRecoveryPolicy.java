package com.example.xtreamtv;
final class PlaybackRecoveryPolicy {
 private PlaybackRecoveryPolicy(){}
 static int sdrPathForRetry(boolean forceSdr){return forceSdr?0:-1;}
 static boolean isNetworkFailure(int errorCode){return errorCode==2001||errorCode==2002;}
 static String nextTransport(String active,String configured,boolean cronetReady,boolean httpEngineReady){
  if("Cronet".equals(active)||"HttpEngine".equals(active))return "OkHttp";
  if("OkHttp".equals(active)){if("Cronet".equals(configured)&&cronetReady)return "Cronet";if("HttpEngine".equals(configured)&&httpEngineReady)return "HttpEngine";}
  return null;
 }
 static String defaultLiveFormat(String saved){
  if(saved==null||saved.isEmpty()||"auto".equalsIgnoreCase(saved))return "auto";
  if("auto_v2".equalsIgnoreCase(saved))return "auto_v2";
  if("ts".equalsIgnoreCase(saved))return "ts";
  if("mpd".equalsIgnoreCase(saved))return "mpd";
  return "m3u8";
 }
 static String liveFormatForRequest(String selection,String override){
  if(isLiveFormat(override))return override.toLowerCase(java.util.Locale.ROOT);
  if("ts".equalsIgnoreCase(selection)||"mpd".equalsIgnoreCase(selection))return selection.toLowerCase(java.util.Locale.ROOT);
  if("auto_v2".equalsIgnoreCase(selection))return "ts";
  return "m3u8";
 }
 static boolean isLiveFormat(String value){return "m3u8".equalsIgnoreCase(value)||"ts".equalsIgnoreCase(value)||"mpd".equalsIgnoreCase(value);}
 static String alternateLiveFormat(String selection,String current){
  if("auto_v2".equalsIgnoreCase(selection)){if("ts".equalsIgnoreCase(current))return "m3u8";if("m3u8".equalsIgnoreCase(current))return "mpd";return null;}
  if("auto".equalsIgnoreCase(selection)){if("m3u8".equalsIgnoreCase(current))return "ts";if("ts".equalsIgnoreCase(current))return "mpd";return null;}
  if("m3u8".equalsIgnoreCase(current))return "ts";
  if("ts".equalsIgnoreCase(current)||"mpd".equalsIgnoreCase(current))return "m3u8";
  return null;
 }
 static boolean shouldTryFormatFallback(boolean parserFailure,int httpStatus){return parserFailure||httpStatus==415;}
 static boolean canRetryNetwork(boolean playbackVisible,boolean stockEngine,boolean playing,int attempts,String alternative){return playbackVisible&&!stockEngine&&playing&&attempts<1&&alternative!=null&&!alternative.isEmpty();}
 static boolean canRetryFormat(boolean live,boolean playing,int attempts,String alternative,boolean autoSelection){return live&&playing&&attempts<(autoSelection?2:1)&&isLiveFormat(alternative);}
}
