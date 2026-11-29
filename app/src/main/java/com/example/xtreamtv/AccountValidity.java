package com.example.xtreamtv;
import java.util.Locale;
final class AccountValidity {
 static String rejection(int auth,String status,String expiry,long now){
  if(auth!=1)return "Login rejected. Enter valid IPTV details.";
  String state=status==null?"":status.trim().toLowerCase(Locale.ROOT);
  if(!state.isEmpty()&&!state.equals("active")&&!state.equals("enabled")&&!state.equals("null"))return state.equals("expired")?"Subscription expired. Enter new details.":"Account inactive. Check your provider.";
  if(expiry!=null&&!expiry.trim().isEmpty()&&!expiry.equalsIgnoreCase("null"))try{long exp=Long.parseLong(expiry.trim());if(exp>100000000000L)exp/=1000L;if(exp>0&&exp<=now)return "Subscription expired. Enter new details.";}catch(NumberFormatException ignored){}
  return null;
 }
}
