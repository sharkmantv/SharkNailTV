package com.example.xtreamtv;

public final class AdaptiveBufferPolicyTest {
 static void eq(int got,int want,String note){if(got!=want)throw new AssertionError(note+": "+got+" != "+want);}
 public static void main(String[] args){
  eq(AdaptiveBufferPolicy.effective(100,100,false),100,"native baseline");
  eq(AdaptiveBufferPolicy.effective(100,500,false),500,"learned native threshold");
  eq(AdaptiveBufferPolicy.effective(100,100,true),1000,"GPU SDR minimum");
  eq(AdaptiveBufferPolicy.adjust(100,100,2,0,0,false),250,"increase after repeated rebuffer");
  eq(AdaptiveBufferPolicy.adjust(100,250,0,5000,0,false),500,"increase after long stall");
  eq(AdaptiveBufferPolicy.adjust(100,500,0,0,3,false),250,"decrease after stable sessions");
  eq(AdaptiveBufferPolicy.adjust(100,250,0,0,3,false),100,"return to baseline after stability");
  eq(AdaptiveBufferPolicy.adjust(100,1000,2,0,0,true),1500,"GPU SDR adapts above its safe floor");
  eq(AdaptiveBufferPolicy.adjust(100,1500,0,0,3,true),1000,"GPU SDR never drops below safe floor");
  eq(AdaptiveBufferPolicy.adjust(2500,2500,5,10000,0,false),2500,"explicit reference profile remains unchanged");
  System.out.println("Adaptive buffer policy tests passed");
 }
}
