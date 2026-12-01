package com.example.xtreamtv;

public final class PlaybackRecoveryPolicyTest {
 static void eq(Object got,Object want,String note){if(want==null?got!=null:!want.equals(got))throw new AssertionError(note+": "+got+" != "+want);}
 static void yes(boolean value,String note){if(!value)throw new AssertionError(note);}
 public static void main(String[] args){
  eq(PlaybackRecoveryPolicy.nextTransport("Cronet","Cronet",true,false),"OkHttp","Cronet fallback");
  eq(PlaybackRecoveryPolicy.nextTransport("HttpEngine","HttpEngine",false,true),"OkHttp","HttpEngine fallback");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","Cronet",true,false),"Cronet","retry ready configured Cronet");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","Cronet",false,false),null,"do not select unready Cronet");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","OkHttp",true,true),null,"no unnecessary transport switch");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat(null),"m3u8","M3U8 default for fresh installs");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("m3u8"),"m3u8","retain saved HLS");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("ts"),"ts","retain explicit TS preference");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto",""),"m3u8","Auto starts with HLS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto","ts"),"ts","Auto retry uses TS override");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("ts",""),"ts","manual TS stays TS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("m3u8",""),"m3u8","manual HLS stays HLS");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("m3u8"),"ts","HLS to TS");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("ts"),"m3u8","TS to HLS");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("mp4"),null,"VOD extension excluded");
  eq(PlaybackRecoveryPolicy.sdrPathForRetry(true),0,"Force SDR preserved after retry");
  eq(PlaybackRecoveryPolicy.sdrPathForRetry(false),-1,"native mode preserved after retry");
  yes(PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,0,"OkHttp"),"network retry allowed for live preview or fullscreen");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(false,false,true,0,"OkHttp"),"network retry excluded from VOD");
  yes(PlaybackRecoveryPolicy.isNetworkFailure(2001),"connection failure recognized");
  yes(PlaybackRecoveryPolicy.isNetworkFailure(2002),"timeout recognized");
  yes(!PlaybackRecoveryPolicy.isNetworkFailure(2004),"HTTP status is not transport failure");
  yes(PlaybackRecoveryPolicy.shouldTryFormatFallback(true,401),"parser error can try alternate");
  yes(PlaybackRecoveryPolicy.shouldTryFormatFallback(false,415),"415 can try alternate");
  yes(!PlaybackRecoveryPolicy.shouldTryFormatFallback(false,404),"404 is not assumed to be format mismatch");
  yes(!PlaybackRecoveryPolicy.shouldTryFormatFallback(false,403),"403 is not retried as format");
  yes(PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,0,"OkHttp"),"visible live transport retry");
  yes(PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,0,"Cronet"),"visible VOD transport retry");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,true,true,0,"OkHttp"),"stock engine excluded");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,false,false,0,"OkHttp"),"paused player excluded");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,1,"OkHttp"),"bounded to one alternate");
  yes(PlaybackRecoveryPolicy.canRetryFormat(true,true,0,"ts"),"live format retry");
  yes(!PlaybackRecoveryPolicy.canRetryFormat(false,true,0,"ts"),"VOD excluded");
  yes(PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,0,"OkHttp"),"preview/fullscreen live transport fallback");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(false,false,true,0,"OkHttp"),"VOD transport is not retried as live");
  System.out.println("Playback recovery policy tests passed");
 }
}
