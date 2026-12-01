package com.example.xtreamtv;
public final class RefreshMatchTest {
 static void eq(int got,int want,String note){if(got!=want)throw new AssertionError(note+": "+got+" != "+want);}
 static void yes(boolean v,String note){if(!v)throw new AssertionError(note);}
 public static void main(String[] args){
  float[] modes={24,48,50,60,100,120,23.976f,59.94f,119.88f};
  eq(RefreshMatch.select(60,24,modes),5,"24 fps cinema");
  eq(RefreshMatch.select(60,25,modes),4,"UK 25 fps");
  eq(RefreshMatch.select(60,50,modes),4,"UK 50 fps");
  eq(RefreshMatch.select(100,59.94f,modes),8,"US fractional");
  eq(RefreshMatch.select(60,29.97f,modes),8,"US 29.97");
  eq(RefreshMatch.select(60,23.976f,modes),8,"fractional film");
  eq(RefreshMatch.select(60,30,modes),-1,"already matched");
  eq(RefreshMatch.select(60,25,new float[]{60}),-1,"60-only television");
  eq(RefreshMatch.select(60,Float.NaN,modes),-1,"unknown FPS");
  yes(RefreshMatch.compatible(60,29.97f)&&!RefreshMatch.exact(60,29.97f),"nominal fallback distinct from exact");
  yes(!RefreshMatch.compatible(60,24),"3:2 is not integer");
  yes(!RefreshMatch.shouldMatchRefresh(false),"preview never requests a refresh-rate switch");
  yes(RefreshMatch.shouldMatchRefresh(true),"fullscreen keeps automatic refresh matching");
  yes(!RefreshMatch.allowSurfaceHint(false),"preview defers transient surface FPS hints");
  yes(RefreshMatch.allowSurfaceHint(true),"fullscreen retains surface FPS hint fallback");
  yes(RefreshMatch.preserveWindowMatch(true,true,true),"keep matched refresh while changing Live TV channel");
  yes(!RefreshMatch.preserveWindowMatch(true,true,false),"no previous match to preserve");
  yes(!RefreshMatch.preserveWindowMatch(true,false,true),"manual display mode is not overridden");
  yes(!RefreshMatch.preserveWindowMatch(false,true,true),"Movies and Series do not inherit Live TV match");
  yes(RefreshMatch.activeLiveView(true,false,true,true,false),"preview refresh active");
  yes(RefreshMatch.activeLiveView(true,true,false,true,false),"fullscreen refresh active");
  yes(!RefreshMatch.activeLiveView(false,false,true,true,false),"non-live page excluded");
  yes(!RefreshMatch.activeLiveView(true,false,false,true,false),"detached preview excluded");
  yes(!RefreshMatch.activeLiveView(true,false,true,false,false),"missing player excluded");
  yes(!RefreshMatch.activeLiveView(true,true,false,true,true),"stopped activity excluded");
  System.out.println("PASS: refresh matching and Live TV preview/fullscreen scope, UK/US, fractional FPS and unsupported modes");
 }
}
