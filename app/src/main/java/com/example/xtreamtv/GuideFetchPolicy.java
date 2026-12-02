package com.example.xtreamtv;
final class GuideFetchPolicy {
 private GuideFetchPolicy(){}
 static boolean shouldFetchFallback(boolean extended,boolean fullScheduleEmpty,boolean nowMissing,boolean nextMissing){
  return extended?fullScheduleEmpty:(nowMissing||nextMissing);
 }
}
