package com.example.xtreamtv;
public final class GuideFetchPolicyTest {
 static void yes(boolean v,String note){if(!v)throw new AssertionError(note);}
 static void no(boolean v,String note){if(v)throw new AssertionError(note);}
 public static void main(String[] args){
  no(GuideFetchPolicy.shouldFetchFallback(true,false,true,true),"do not fetch short EPG when full schedule exists");
  yes(GuideFetchPolicy.shouldFetchFallback(true,true,true,true),"short fallback only when full schedule is empty");
  no(GuideFetchPolicy.shouldFetchFallback(false,false,false,false),"complete Now/Next needs one request");
  yes(GuideFetchPolicy.shouldFetchFallback(false,false,true,false),"missing Now triggers supplement");
  yes(GuideFetchPolicy.shouldFetchFallback(false,false,false,true),"missing Next triggers supplement");
  System.out.println("Guide fetch policy tests passed");
 }
}
