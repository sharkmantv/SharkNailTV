package com.example.xtreamtv;

public final class CodecPreferencePolicyTest {
 static void eq(int got,int want,String note){if(got!=want)throw new AssertionError(note+": "+got+" != "+want);}
 public static void main(String[] args){
  String[] names={"c2.android.avc.decoder","c2.vendor.avc.decoder","OMX.google.h264.decoder"};
  eq(CodecPreferencePolicy.preferredIndex(names,"c2.vendor.avc.decoder",""),1,"remembered decoder");
  eq(CodecPreferencePolicy.preferredIndex(names,"missing.decoder","c2.vendor.avc.decoder"),1,"safe fallback when remembered decoder disappeared");
  eq(CodecPreferencePolicy.preferredIndex(names,"missing.decoder","missing.fallback"),-1,"keep platform order when no preference exists");
  eq(CodecPreferencePolicy.preferredIndex(names,"c2.android.avc.decoder","c2.vendor.avc.decoder"),0,"remembered preference wins over fallback");
  System.out.println("Codec preference policy tests passed");
 }
}
