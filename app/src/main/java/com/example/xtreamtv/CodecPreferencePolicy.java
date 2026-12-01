package com.example.xtreamtv;

/** Selects a remembered decoder only when it is still advertised by this device. */
final class CodecPreferencePolicy {
 private CodecPreferencePolicy(){}

 static int preferredIndex(String[] available,String preferred,String fallback){
  if(preferred!=null&&!preferred.isEmpty()){
   for(int i=0;i<available.length;i++)if(preferred.equals(available[i]))return i;
  }
  if(fallback!=null&&!fallback.isEmpty()){
   for(int i=0;i<available.length;i++)if(fallback.equals(available[i]))return i;
  }
  return -1;
 }
}
