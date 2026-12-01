package com.example.xtreamtv;

/** Bounded per-provider startup-threshold adaptation. This is not a buffer-size cap. */
final class AdaptiveBufferPolicy {
 private static final int[] LEVELS={100,250,500,750,1000,1500,2000};
 private AdaptiveBufferPolicy(){}

 private static int normalize(int value){
  if(value==2500)return 2500;
  for(int level:LEVELS)if(level==value)return value;
  return 250;
 }

 static int effective(int baseline,int learned,boolean gpuSdr){
  int floor=normalize(baseline);
  int current=Math.max(floor,normalize(learned));
  return gpuSdr?Math.max(1000,current):current;
 }

 static int adjust(int baseline,int current,int rebuffers,long stalledMs,int stableSessions,boolean gpuSdr){
  int floor=normalize(baseline);
  if(floor==2500)return 2500; // Preserve the separately selected reference profile.
  int value=effective(floor,current,gpuSdr);
  if(rebuffers>=2||stalledMs>=3000){
   for(int level:LEVELS)if(level>value)return level;
   return value;
  }
  if(rebuffers==0&&stalledMs==0&&stableSessions>=3){
   int previous=floor;
   for(int level:LEVELS){
    if(level>=value)break;
    previous=level;
   }
   return Math.max(gpuSdr?1000:floor,previous);
  }
  return value;
 }
}
