package com.example.xtreamtv;
public final class PlaybackRecoveryPolicyTest {
 static void eq(Object got,Object want,String note){if(want==null?got!=null:!want.equals(got))throw new AssertionError(note+": "+got+" != "+want);}
 static void yes(boolean value,String note){if(!value)throw new AssertionError(note);}
 public static void main(String[] args){
  eq(PlaybackRecoveryPolicy.nextTransport("Cronet","Cronet",true,false),"OkHttp","Cronet fallback");
  eq(PlaybackRecoveryPolicy.nextTransport("HttpEngine","HttpEngine",false,true),"OkHttp","HttpEngine fallback");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","Cronet",true,false),"Cronet","ready Cronet");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","Cronet",false,false),null,"unready Cronet");
  eq(PlaybackRecoveryPolicy.nextTransport("OkHttp","OkHttp",true,true),null,"no unnecessary switch");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat(null),"auto_v2","fresh default V2");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("auto"),"auto","retain original Auto");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("auto_v2"),"auto_v2","retain Auto V2");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("auto"),"auto","Auto persists across relaunch/login");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("m3u8"),"m3u8","retain HLS");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("ts"),"ts","retain TS");
  eq(PlaybackRecoveryPolicy.defaultLiveFormat("mpd"),"mpd","retain DASH");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto",""),"m3u8","Auto starts HLS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto_v2",""),"ts","Auto V2 starts TS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto_v2","m3u8"),"m3u8","Auto V2 HLS retry");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto_v2","mpd"),"mpd","Auto V2 DASH retry");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto","ts"),"ts","Auto TS retry");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("auto","mpd"),"mpd","Auto DASH retry");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("ts",""),"ts","manual TS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("m3u8",""),"m3u8","manual HLS");
  eq(PlaybackRecoveryPolicy.liveFormatForRequest("mpd",""),"mpd","manual DASH");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto","m3u8"),"ts","Auto HLS to TS");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto_v2","ts"),"m3u8","Auto V2 TS to HLS");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto_v2","m3u8"),"mpd","Auto V2 HLS to DASH");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto_v2","mpd"),null,"Auto V2 bounded after DASH");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto","ts"),"mpd","Auto TS to DASH");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto","mpd"),null,"Auto bounded after DASH");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("m3u8","m3u8"),"ts","manual HLS alternate");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("ts","ts"),"m3u8","manual TS alternate");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("mpd","mpd"),"m3u8","manual DASH alternate");
  eq(PlaybackRecoveryPolicy.alternateLiveFormat("auto","mp4"),null,"VOD excluded");
  eq(PlaybackRecoveryPolicy.sdrPathForRetry(true),0,"Force SDR preserved");
  eq(PlaybackRecoveryPolicy.sdrPathForRetry(false),-1,"native mode preserved");
  yes(PlaybackRecoveryPolicy.isNetworkFailure(2001),"connection failure");
  yes(PlaybackRecoveryPolicy.isNetworkFailure(2002),"timeout");
  yes(!PlaybackRecoveryPolicy.isNetworkFailure(2004),"not network failure");
  yes(PlaybackRecoveryPolicy.shouldTryFormatFallback(true,401),"parser failure fallback");
  yes(PlaybackRecoveryPolicy.shouldTryFormatFallback(false,415),"415 fallback");
  yes(!PlaybackRecoveryPolicy.shouldTryFormatFallback(false,404),"404 not format fallback");
  yes(!PlaybackRecoveryPolicy.shouldTryFormatFallback(false,403),"403 not format fallback");
  yes(PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,0,"OkHttp"),"visible network retry");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(false,false,true,0,"OkHttp"),"no VOD network retry");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,true,true,0,"OkHttp"),"no stock engine retry");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,false,false,0,"OkHttp"),"no paused retry");
  yes(!PlaybackRecoveryPolicy.canRetryNetwork(true,false,true,1,"OkHttp"),"network retry bounded");
  yes(PlaybackRecoveryPolicy.canRetryFormat(true,true,0,"ts",true),"Auto retry one");
  yes(PlaybackRecoveryPolicy.canRetryFormat(true,true,1,"mpd",true),"Auto retry two");
  yes(!PlaybackRecoveryPolicy.canRetryFormat(true,true,2,null,true),"Auto stops after DASH");
  yes(PlaybackRecoveryPolicy.canRetryFormat(true,true,0,"ts",false),"manual alternate");
  yes(!PlaybackRecoveryPolicy.canRetryFormat(true,true,1,"mpd",false),"manual retry bounded");
  yes(!PlaybackRecoveryPolicy.canRetryFormat(false,true,0,"ts",true),"VOD excluded");
  System.out.println("Playback recovery policy tests passed");
 }
}
