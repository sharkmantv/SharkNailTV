package com.example.xtreamtv;

import android.content.Context;
import android.graphics.*;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;

/** UHD artwork layers with accessible, independent native TV controls. */
final class PremiumMockupHome {
 static final int[][] AREAS={{20,477,438,390},{459,477,385,390},{845,477,389,390},{1235,477,397,390}};
 static final int[][] RIMS={{58,510,439,831},{475,510,829,828},{867,511,1219,828},{1257,511,1601,828}};
 static Bitmap backdrop;
 static final Bitmap[] cards=new Bitmap[4];
 static void trimArtwork(){backdrop=null;java.util.Arrays.fill(cards,null);}
 static int artworkSample(MainActivity a){
  android.app.ActivityManager am=(android.app.ActivityManager)a.getSystemService(Context.ACTIVITY_SERVICE);
  android.view.Display.Mode mode=a.getWindowManager().getDefaultDisplay().getMode();
  boolean constrained=am!=null&&(am.isLowRamDevice()||am.getMemoryClass()<=128);
  // Retain the approved UHD layers on full-size 4K outputs. Reduce decode RAM only
  // on constrained devices with HD output; the original artwork stays packaged.
  return constrained&&Math.max(mode.getPhysicalWidth(),mode.getPhysicalHeight())<=1920?2:1;
 }
 static void prepare(MainActivity a){
  if(backdrop!=null)return;
  int sample=artworkSample(a);
  try{decodeArtwork(a,sample);}
  catch(OutOfMemoryError first){trimArtwork();if(sample==2)throw first;decodeArtwork(a,2);}
 }
 static void decodeArtwork(MainActivity a,int sample){
  BitmapFactory.Options o=new BitmapFactory.Options();o.inScaled=false;o.inSampleSize=sample;
  Bitmap background=BitmapFactory.decodeResource(a.getResources(),R.drawable.design34_backdrop,o);
  int[] ids={R.drawable.design34_card_0,R.drawable.design34_card_1,R.drawable.design34_card_2,R.drawable.design34_card_3};
  Bitmap[] decoded=new Bitmap[4];
  if(background==null||Math.abs(background.getWidth()-3840/sample)>1||Math.abs(background.getHeight()-2160/sample)>1)throw new IllegalStateException("Home artwork dimensions invalid");
  for(int i=0;i<4;i++){
   decoded[i]=BitmapFactory.decodeResource(a.getResources(),ids[i],o);
   int[] area=AREAS[i];int expectedW=Math.round((area[0]+area[2])*3840f/1648)-Math.round(area[0]*3840f/1648);int expectedH=Math.round((area[1]+area[3])*2160f/928)-Math.round(area[1]*2160f/928);
   if(decoded[i]==null||Math.abs(decoded[i].getWidth()-expectedW/sample)>1||Math.abs(decoded[i].getHeight()-expectedH/sample)>1)throw new IllegalStateException("Card artwork dimensions invalid "+i);
  }
  System.arraycopy(decoded,0,cards,0,4);backdrop=background;
  android.util.Log.i("SharkUHD","Artwork sample="+sample+" dimensions="+backdrop.getWidth()+"x"+backdrop.getHeight());
 }
 static void show(MainActivity a){
  prepare(a);a.body.removeAllViews();a.body.setPadding(0,0,0,0);
  DesignLayout root=new DesignLayout(a);a.body.addView(root,new LinearLayout.LayoutParams(-1,-1));
  root.setBackgroundColor(0xff06122c);
  ImageView art=new ImageView(a);art.setImageBitmap(backdrop);art.setScaleType(ImageView.ScaleType.FIT_XY);
  art.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);art.setFocusable(false);
  root.place(art,0,0,1648,928);
  ImageView logo=new ImageView(a);logo.setImageResource(R.drawable.sky_shark_home_brand);logo.setScaleType(ImageView.ScaleType.FIT_CENTER);if(logo.getDrawable() instanceof android.graphics.drawable.BitmapDrawable)((android.graphics.drawable.BitmapDrawable)logo.getDrawable()).setFilterBitmap(true);logo.setContentDescription("SHARK SKY");root.place(logo,611,5,426,109);
  // Anchored to the lower lip of each character in the approved render.
  int[][] mouths={{300,294},{669,295},{1008,301},{1439,285}};
  for(int i=0;i<4;i++)root.place(new MouthDrop(a,i),mouths[i][0]-16,mouths[i][1],32,106);
  String[] dests={"Live TV","Movies","Series","Settings"};View[] tiles=new View[4];
  for(int i=0;i<4;i++){
   String dest=dests[i];HoldingTile tile=new HoldingTile(a,i,dest);tile.setId(View.generateViewId());
   tile.setOnTouchListener((view,e)->{if(e.getActionMasked()==MotionEvent.ACTION_DOWN)view.requestFocus();return false;});
   tile.setOnClickListener(view->a.navigateHome(dest));int[] p=AREAS[i];root.place(tile,p[0],p[1],p[2],p[3]);tiles[i]=tile;
  }
  // Soft glints on the lower metal edges of the first three cards.
  for(int i=0;i<3;i++){int[] rim=RIMS[i];int x=(rim[0]+rim[2])/2;root.place(new MetalGlint(a,i),x-30,rim[3]-18,60,36);}
  for(int i=0;i<4;i++){tiles[i].setNextFocusLeftId(tiles[Math.max(0,i-1)].getId());tiles[i].setNextFocusRightId(tiles[Math.min(3,i+1)].getId());}
  tiles[0].requestFocus();root.post(()->{if(root.isAttachedToWindow()&&!root.hasFocus())tiles[0].requestFocus();});
 }
 static boolean animations(){return android.os.Build.VERSION.SDK_INT<26||android.animation.ValueAnimator.areAnimatorsEnabled();}
 static final class MetalGlint extends View{
  final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);final Path star=new Path();final int offset;
  MetalGlint(Context c,int i){super(c);offset=i*1300;setFocusable(false);setClickable(false);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
  @Override protected void onDraw(Canvas c){
   if(!isShown()||!isAttachedToWindow()||getWindowVisibility()!=VISIBLE||!animations())return;
   float t=((SystemClock.uptimeMillis()+offset)%4400)/4400f;
   float f=t<.28f?(float)Math.pow(Math.sin(Math.PI*t/.28f),2):0;
   if(f>.01f){
    float x=getWidth()/2f,y=getHeight()/2f,r=Math.max(1,getHeight()*.43f);
    paint.setShader(new RadialGradient(x,y,r,new int[]{Color.argb((int)(160*f),255,255,255),Color.argb((int)(65*f),185,220,255),0x00ffffff},null,Shader.TileMode.CLAMP));c.drawCircle(x,y,r,paint);paint.setShader(null);
    float a=getWidth()*.39f*f,b=getHeight()*.27f*f,q=Math.max(.6f,b*.13f);
    star.reset();star.moveTo(x-a,y);star.lineTo(x-q,y-q);star.lineTo(x,y-b);star.lineTo(x+q,y-q);star.lineTo(x+a,y);star.lineTo(x+q,y+q);star.lineTo(x,y+b);star.lineTo(x-q,y+q);star.close();
    paint.setColor(Color.argb((int)(230*f),255,255,255));c.drawPath(star,paint);
   }
   postInvalidateDelayed(50);
  }
 }
 static final class MouthDrop extends View{
  final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);final Path drop=new Path();final int offset;
  MouthDrop(Context c,int i){super(c);offset=i*613;setFocusable(false);setClickable(false);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
  @Override protected void onDraw(Canvas c){
   if(!isShown()||getWindowVisibility()!=VISIBLE||!animations())return;
   float phase=((SystemClock.uptimeMillis()+offset)%2800)/2800f;
   float w=getWidth(),h=getHeight();
   if(phase<.75f){
    float t=phase/.75f,x=w*.50f,y=h*.07f+h*.78f*t*t;
    float radius=Math.max(1.5f,w*.105f);int opacity=(int)(255*Math.min(1,(1-t)*5));
    drop.reset();drop.moveTo(x,y-radius*2.4f);drop.cubicTo(x-radius*.3f,y-radius*.5f,x-radius,y,x-radius,y+radius*.45f);drop.cubicTo(x-radius,y+radius*2.05f,x+radius,y+radius*2.05f,x+radius,y+radius*.45f);drop.cubicTo(x+radius,y,x+radius*.3f,y-radius*.5f,x,y-radius*2.4f);drop.close();
    p.setShader(null);p.setColor(Color.argb(opacity,150,9,20));c.drawPath(drop,p);
    p.setColor(Color.argb(opacity*3/4,239,62,72));c.drawOval(x-radius*.55f,y,x-radius*.05f,y+radius*.9f,p);
   }
   if(isShown())postInvalidateDelayed(40);
  }
 }
 static final class HoldingTile extends View{
  final int index;final Bitmap cardBitmap;final Paint art=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG),glow=new Paint(Paint.ANTI_ALIAS_FLAG);
  final RectF rim,artBounds;
  HoldingTile(MainActivity a,int i,String title){super(a);index=i;cardBitmap=cards[i];int[] box=AREAS[i],r=RIMS[i];
   rim=new RectF(r[0]-box[0],r[1]-box[1],r[2]-box[0],r[3]-box[1]);artBounds=new RectF(0,0,box[2],box[3]);
   setContentDescription(title);setFocusable(true);setFocusableInTouchMode(true);setClickable(true);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
  }
  @Override protected void onFocusChanged(boolean f,int direction,Rect previous){super.onFocusChanged(f,direction,previous);invalidate();}
  @Override protected void onDraw(Canvas c){super.onDraw(c);int saved=c.save();
   int[] b=AREAS[index];c.scale(getWidth()/(float)b[2],getHeight()/(float)b[3]);
   c.drawBitmap(cardBitmap,null,artBounds,art);
   if(isFocused()){
    boolean animate=animations();
    float phase=FlamePulse.phase();
    FlamePulse.draw(c,glow,rim,35,1,phase);
    if(animate&&isShown()&&isAttachedToWindow())postInvalidateOnAnimation();
   }
   c.restoreToCount(saved);
  }
 }
 static final class DesignLayout extends ViewGroup{
  final List<int[]> coords=new ArrayList<>();DesignLayout(MainActivity a){super(a);}
  void place(View v,int x,int y,int w,int h){coords.add(new int[]{x,y,w,h});addView(v,new LayoutParams(w,h));}
  int xx(int x,int w){return Math.round(x*w/1648f);}int yy(int y,int h){return Math.round(y*h/928f);}
  @Override protected void onMeasure(int ws,int hs){int w=MeasureSpec.getSize(ws),h=MeasureSpec.getSize(hs);setMeasuredDimension(w,h);for(int i=0;i<getChildCount();i++){int[] p=coords.get(i);getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(1,xx(p[0]+p[2],w)-xx(p[0],w)),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(1,yy(p[1]+p[3],h)-yy(p[1],h)),MeasureSpec.EXACTLY));}}
  @Override protected void onLayout(boolean changed,int l,int t,int r,int b){for(int i=0;i<getChildCount();i++){int[] p=coords.get(i);getChildAt(i).layout(xx(p[0],r-l),yy(p[1],b-t),xx(p[0]+p[2],r-l),yy(p[1]+p[3],b-t));}}
 }
}
