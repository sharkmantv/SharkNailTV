package com.example.xtreamtv;
import java.io.*;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Comparator;
import java.util.concurrent.locks.ReentrantLock;

/** Bounded private cache of downloaded image bytes, never provider credentials or stream data. */
final class PosterDiskCache {
 private static final long MAX_BYTES=64L*1024*1024,MAX_AGE=14L*24*60*60*1000;
 private static final int MAX_IMAGE=8*1024*1024;
 private final File dir;
 private final ReentrantLock[] locks=new ReentrantLock[32];
 private boolean disabled;
 PosterDiskCache(File root){dir=new File(root,"poster-images-v1");for(int i=0;i<locks.length;i++)locks[i]=new ReentrantLock();}
 ReentrantLock lock(String url){return locks[(url.hashCode()&0x7fffffff)%locks.length];}
 private File file(String url)throws Exception{
  byte[] hash=MessageDigest.getInstance("SHA-256").digest(url.getBytes(java.nio.charset.StandardCharsets.UTF_8));
  StringBuilder name=new StringBuilder(64);for(byte b:hash){int n=b&255;name.append(Character.forDigit(n>>>4,16)).append(Character.forDigit(n&15,16));}
  return new File(dir,name.toString()+".img");
 }
 synchronized byte[] read(String url){
  if(disabled)return null;
  try{File f=file(url);long size=f.length();if(size<=0||size>MAX_IMAGE||System.currentTimeMillis()-f.lastModified()>MAX_AGE){f.delete();return null;}
   byte[] data=new byte[(int)size];try(DataInputStream in=new DataInputStream(new FileInputStream(f))){in.readFully(data);}
   return data;
  }catch(Exception ignored){return null;}
 }
 synchronized void remove(String url){try{file(url).delete();}catch(Exception ignored){}}
 synchronized void write(String url,byte[] data){
  if(disabled||data.length==0||data.length>MAX_IMAGE)return;
  File tmp=null;
  try{if(!dir.isDirectory()&&!dir.mkdirs())return;File target=file(url);tmp=File.createTempFile("poster-",".tmp",dir);
   try(FileOutputStream out=new FileOutputStream(tmp)){out.write(data);}
   if(!tmp.renameTo(target)){target.delete();if(!tmp.renameTo(target))return;}
   trim();
  }catch(Exception ignored){}finally{if(tmp!=null)tmp.delete();}
 }
 synchronized void disable(){disabled=true;}
 synchronized void clear(boolean stop){disabled=stop;File[] files=dir.listFiles();if(files!=null)for(File f:files)if(f.isFile())f.delete();}
 synchronized void pruneExpired(){if(disabled)return;File[] files=dir.listFiles((d,n)->n.endsWith(".img"));if(files!=null){long now=System.currentTimeMillis();for(File f:files)if(now-f.lastModified()>MAX_AGE)f.delete();}trim();}
 private void trim(){File[] files=dir.listFiles((d,n)->n.endsWith(".img"));if(files==null)return;long size=0;for(File f:files)size+=f.length();if(size<=MAX_BYTES)return;Arrays.sort(files,Comparator.comparingLong(File::lastModified));for(File f:files){if(size<=MAX_BYTES)break;long n=f.length();if(f.delete())size-=n;}}
}
