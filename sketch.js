// 採用指定的柔和馬卡龍色系，並賦予不同的分數倍率
const starTypes = [
  { color: '#fbf8cc', mult: 1 },
  { color: '#fde4cf', mult: 1 },
  { color: '#ffcfd2', mult: 5 }, // 粉色，分數 5 倍！
  { color: '#f1c0e8', mult: 3 }, // 淺粉紫，分數 3 倍！
  { color: '#cfbaf0', mult: 1 }, 
  { color: '#a3c4f3', mult: 1 }, 
  { color: '#90dbf4', mult: 1 }, 
  { color: '#8eecf5', mult: 1 }, 
  { color: '#98f5e1', mult: 1 }, 
  { color: '#b9fbc0', mult: 1 }
];

let stars = [];
const NUM_STARS = 20; // 畫面上的星星數量

let bgStars = [];
const NUM_BG_STARS = 150; // 背景小光點數量

let gameState = 'START'; // 遊戲狀態：'START', 'PLAYING', 'GAMEOVER'
let score = 0;
let timer = 45;
let lastSecondTime = 0;
let scoreTexts = []; // 紀錄飄浮加分文字
let comboCount = 0; // 連擊次數
let maxComboCount = 0; // 最高連擊次數
let isPaused = false; // 暫停狀態

let fireworks = []; // 遊戲結束的煙火陣列

let spaceship = { y: 60, width: 140, height: 70 };

let claw = {
  angle: 0, angleDir: 1, len: 80, baseLen: 80,
  state: 'SWING', // 'SWING', 'SHOOT', 'STRUGGLE', 'RETRACT'
  speed: 25, caughtStar: null // 加快發射與空爪收回的速度
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  // 產生背景閃爍小光點
  for (let i = 0; i < NUM_BG_STARS; i++) {
    bgStars.push(new BackgroundStar());
  }
}

function draw() {
  // 利用帶有透明度的黑色背景覆蓋，產生淡淡的拖影效果
  push();
  fill(0, 50); 
  noStroke();
  rect(0, 0, width, height);
  pop();
  
  // 更新並繪製背景星空
  for (let bgStar of bgStars) {
    bgStar.update();
    bgStar.display();
  }
  
  if (gameState === 'START') {
    drawStartScreen();
  } else if (gameState === 'PLAYING') {
    drawGameplay();
  } else if (gameState === 'GAMEOVER') {
    drawGameOverScreen();
  }
}

function startGame() {
  score = 0;
  timer = 45;
  scoreTexts = [];
  comboCount = 0;
  maxComboCount = 0;
  isPaused = false;
  fireworks = [];
  stars = [];
  for (let i = 0; i < NUM_STARS; i++) {
    stars.push(new Star());
  }
  claw.state = 'SWING';
  claw.len = claw.baseLen;
  claw.caughtStar = null;
  gameState = 'PLAYING';
  lastSecondTime = millis();
}

function drawGameplay() {
  if (!isPaused) {
    // 時間更新
    if (millis() - lastSecondTime >= 1000) {
      timer--;
      lastSecondTime = millis();
      if (timer <= 0) gameState = 'GAMEOVER';
    }

    // 每 3 秒 (大約 180 幀) 產生一個新的星星
    if (frameCount % 180 === 0) {
      stars.push(new Star());
    }
    
    // 每約 8 秒 (大約 500 幀) 產生一個時鐘道具
    if (frameCount % 500 === 0) {
      stars.push(new ClockItem());
    }
    
    // 為了避免時間久了畫面卡頓，限制畫面上最多只保留 80 顆星星
    if (stars.length > 80) {
      stars.shift(); // 移除最舊的星星
    }

    // 處理星星之間的互相碰撞與反彈 (恢復物理碰撞)
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        let s1 = stars[i];
        let s2 = stars[j];
        
        // 如果其中一顆星星已經被爪子抓到了，就不參與碰撞
        if (s1.isCaught || s2.isCaught) continue;
        
        let dx = s2.x - s1.x;
        let dy = s2.y - s1.y;
        let distSq = dx * dx + dy * dy;
        
        // 設定碰撞半徑 (稍微小於視覺大小)
        let minDist = (s1.size * 0.45) + (s2.size * 0.45);
        let minDistSq = minDist * minDist;
        
        if (distSq < minDistSq) {
          let distance = sqrt(distSq);
          if (distance === 0) {
            distance = 0.1;
            dx = 0.1;
            dy = 0;
          }
          
          // 計算碰撞面的法線向量
          let nx = dx / distance;
          let ny = dy / distance;
          
          // 將兩顆星星分開，避免互相重疊卡住
          let overlap = minDist - distance;
          s1.x -= nx * overlap * 0.5;
          s1.y -= ny * overlap * 0.5;
          s2.x += nx * overlap * 0.5;
          s2.y += ny * overlap * 0.5;
          
          // 計算相對速度
          let dvx = s2.vx - s1.vx;
          let dvy = s2.vy - s1.vy;
          
          // 沿著法線方向的速度
          let vn = dvx * nx + dvy * ny;
          
          // 如果星星已經在遠離，就不再處理反彈速度
          if (vn > 0) continue;
          
          // 假設質量與星星尺寸成正比
          let m1 = s1.size;
          let m2 = s2.size;
          
          // 彈性碰撞的衝量計算
          let impulse = -(2 * vn) / (1 / m1 + 1 / m2);
          let impulseX = impulse * nx;
          let impulseY = impulse * ny;
          
          // 更新兩顆星星的速度
          s1.vx -= impulseX / m1;
          s1.vy -= impulseY / m1;
          s2.vx += impulseX / m2;
          s2.vy += impulseY / m2;
          
          // 碰撞後增加一點亂數旋轉效果
          s1.rotationSpeed += random(-0.2, 0.2);
          s2.rotationSpeed += random(-0.2, 0.2);
        }
      }
    }
  } else {
    // 暫停時持續更新 lastSecondTime，避免解除暫停時時間瞬間扣除
    lastSecondTime = millis();
  }

  for (let star of stars) {
    if (!isPaused) star.update();
    star.display();
  }

  if (!isPaused) updateClaw();
  drawClaw();
  drawSpaceship();
  
  // 繪製暫停遮罩
  if (isPaused) {
    push();
    fill(0, 150);
    noStroke();
    rect(0, 0, width, height);
    fill(255);
    textSize(80);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = '#fff';
    text("PAUSED", width / 2, height / 2);
    pop();
  }
  
  drawUI();

  // 繪製加分飄浮文字特效
  for (let i = scoreTexts.length - 1; i >= 0; i--) {
    let st = scoreTexts[i];
    if (!isPaused) {
      st.y -= 2;
      st.alpha -= 5;
    }
    push();
    // 使用星星的顏色，並加上黑色外框讓文字更明顯
    let c = color(st.color || '#ffe664');
    c.setAlpha(st.alpha);
    fill(c);
    stroke(0, st.alpha);
    strokeWeight(4);
    textSize(st.mult > 1 ? 45 : 30); // 吃到高倍率星星時文字會變大
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    text(st.text, st.x, st.y);
    pop();
    if (st.alpha <= 0) scoreTexts.splice(i, 1);
  }
}

function updateClaw() {
  if (claw.state === 'SWING') {
    claw.angle += 0.035 * claw.angleDir;
    if (claw.angle > PI / 2.5 || claw.angle < -PI / 2.5) claw.angleDir *= -1;
  } else if (claw.state === 'SHOOT') {
    claw.len += claw.speed;
    let tipX = width / 2 + sin(claw.angle) * claw.len;
    let tipY = spaceship.y + cos(claw.angle) * claw.len;

    if (tipX < 0 || tipX > width || tipY > height) {
      claw.state = 'RETRACT';
    } else {
      // 碰撞偵測 (判定是否抓到星星)
      for (let i = stars.length - 1; i >= 0; i--) {
        let s = stars[i];
        if (dist(tipX, tipY, s.x, s.y) < s.size * 0.5 + 25) { // 擴大判定範圍，變得更好抓
          s.isCaught = true;
          claw.caughtStar = s;
          stars.splice(i, 1); // 從畫面上移除，交給爪子保管
          claw.state = 'STRUGGLE'; // 進入角力掙扎狀態
          break;
        }
      }
    }
  } else if (claw.state === 'STRUGGLE') {
    // 星星掙扎逃跑 (調降大星星的逃跑速度)
    let escapeSpeed = 1 + claw.caughtStar.mult * 0.5; 
    if (claw.caughtStar.size < 55 || claw.caughtStar.isClock) {
      escapeSpeed = -15; // 小星星或時鐘道具不掙扎，自動快速收回
    }
    claw.len += escapeSpeed;
    
    // 如果被拉到畫面外，星星逃脫成功
    if (claw.len > height) {
      claw.caughtStar.isCaught = false;
      // 更新星星的絕對位置，並賦予一個逃跑的拋物線速度，放回陣列
      claw.caughtStar.x = width / 2 + sin(claw.angle) * claw.len;
      claw.caughtStar.y = spaceship.y + cos(claw.angle) * claw.len + claw.caughtStar.size * 0.3;
      claw.caughtStar.vx = random(-5, 5);
      claw.caughtStar.vy = random(2, 5);
      stars.push(claw.caughtStar);
      
      claw.caughtStar = null;
      comboCount = 0; // 星星逃脫會中斷連擊懲罰
      claw.state = 'RETRACT'; // 收回空爪子
    }
    // 如果成功拉回原點，捕獲成功
    else if (claw.len <= claw.baseLen) {
      if (claw.caughtStar.isClock) {
        timer += 10;
        scoreTexts.push({ x: width / 2, y: spaceship.y + 50, text: "+10s!", alpha: 255, color: '#90dbf4', mult: 2 });
      } else {
        let basePoints = Math.floor(map(claw.caughtStar.size, 30, 80, 500, 50));
        let points = basePoints * claw.caughtStar.mult;
        score += points;
        
        if (claw.caughtStar.mult > 1) {
          comboCount++;
          if (comboCount > maxComboCount) {
            maxComboCount = comboCount;
          }
        } else {
          comboCount = 0; 
        }
        
        let textToShow = "+" + points + (claw.caughtStar.mult > 1 ? " (x" + claw.caughtStar.mult + "!)" : "");
        scoreTexts.push({ x: width / 2, y: spaceship.y + 50, text: textToShow, alpha: 255, color: claw.caughtStar.color, mult: claw.caughtStar.mult });
        
        if (comboCount > 1) {
          let timeBonus = comboCount > 5 ? 5 : comboCount;
          timer += timeBonus;
          scoreTexts.push({ x: width / 2, y: spaceship.y + 100, text: "COMBO x" + comboCount + "!  +" + timeBonus + "s", alpha: 255, color: '#ffcfd2', mult: 2 });
        }
      }
      
      claw.caughtStar = null;
      claw.len = claw.baseLen;
      claw.state = 'SWING';
    }
  } else if (claw.state === 'RETRACT') {
    claw.len -= claw.speed; // 空爪子快速收回
    if (claw.len <= claw.baseLen) {
      claw.len = claw.baseLen;
      claw.state = 'SWING';
    }
  }
}

function drawSpaceship() {
  push();
  translate(width / 2, spaceship.y);
  drawingContext.shadowBlur = 20;
  drawingContext.shadowColor = '#90dbf4';
  
  fill('#cfbaf0');
  stroke('#a3c4f3');
  strokeWeight(4);
  ellipse(0, 0, spaceship.width, spaceship.height);
  
  fill('#8eecf5');
  noStroke();
  arc(0, -10, 70, 70, PI, 0);
  
  fill('#fbf8cc');
  ellipse(-40, 5, 12, 12);
  ellipse(0, 15, 12, 12);
  ellipse(40, 5, 12, 12);
  pop();
}

function drawClaw() {
  push();
  translate(width / 2, spaceship.y);
  stroke('#a3c4f3');
  strokeWeight(3);
  let tipX = sin(claw.angle) * claw.len;
  let tipY = cos(claw.angle) * claw.len;
  line(0, 0, tipX, tipY); // 繩子

  translate(tipX, tipY);
  rotate(-claw.angle); // 讓爪子方向跟隨繩子
  stroke('#ffcfd2');
  strokeWeight(5);
  noFill();
  
  if (claw.state === 'RETRACT' && claw.caughtStar) {
    arc(-10, 0, 30, 40, 0, PI/2); // 抓緊
    arc(10, 0, 30, 40, PI/2, PI);
  } else {
    arc(-15, 5, 30, 40, -PI/6, PI/2); // 張開
    arc(15, 5, 30, 40, PI/2, PI + PI/6);
  }
  pop();

  if (claw.caughtStar) {
    claw.caughtStar.update();
    claw.caughtStar.display();
    
    // 掙扎時顯示提示文字與拉力條 (只有大星星需要手動點擊)
    if (claw.state === 'STRUGGLE' && claw.caughtStar.size >= 55) {
      push();
      let starX = claw.caughtStar.x;
      let starY = claw.caughtStar.y;
      
      // "CLICK!" 文字
      fill(255, 50, 50);
      stroke(255);
      strokeWeight(2);
      textSize(35 + sin(frameCount * 0.5) * 5); // 產生字體大小閃動效果
      textAlign(CENTER, BOTTOM);
      text("CLICK!", starX, starY - claw.caughtStar.size * 0.6 - 20);
      
      // 拉力條外框 (黑色半透明背景)
      let barW = 100;
      let barH = 15;
      let barX = starX - barW / 2;
      let barY = starY - claw.caughtStar.size * 0.6 - 15;
      fill(40, 200);
      rect(barX, barY, barW, barH, 8);
      
      // 計算拉力進度 (爪子長度 claw.len 從 height 到 claw.baseLen)
      let progress = map(claw.len, height, claw.baseLen, 0, 1);
      progress = constrain(progress, 0, 1);
      
      // 拉力條內層進度 (隨著進度變換顏色，紅色快逃脫 -> 綠色快抓到)
      fill(255 * (1 - progress) + 50, 255 * progress, 50);
      noStroke();
      rect(barX + 2, barY + 2, (barW - 4) * progress, barH - 4, 8);
      
      pop();
    }
  }
}

function drawUI() {
  push();
  fill(255);
  noStroke();
  textSize(28);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text("Score: " + score, 30, 30);
  textAlign(RIGHT, TOP);
  text("Time: " + timer, width - 30, 30);
  
  // 顯示當前連擊狀態
  if (comboCount > 1) {
    fill('#ffcfd2');
    stroke(50);
    strokeWeight(4);
    textSize(36);
    textAlign(CENTER, TOP);
    text("🔥 COMBO x" + comboCount + " 🔥", width / 2, 120);
  }
  
  // 暫停按鈕 (右下角)
  let btnW = 120;
  let btnH = 45;
  let btnX = width - btnW - 20;
  let btnY = height - btnH - 20;
  fill(isPaused ? '#98f5e1' : '#ffcfd2');
  stroke(50);
  strokeWeight(3);
  rect(btnX, btnY, btnW, btnH, 10);
  fill(0);
  noStroke();
  textSize(22);
  textAlign(CENTER, CENTER);
  text(isPaused ? "▶ RESUME" : "⏸ PAUSE", btnX + btnW / 2, btnY + btnH / 2 + 2);
  
  pop();
}

function drawStartScreen() {
  push();
  textAlign(CENTER, CENTER);
  fill('#fde4cf');
  textSize(60);
  textStyle(BOLD);
  drawingContext.shadowBlur = 20;
  drawingContext.shadowColor = '#f1c0e8';
  text("Star Catcher Adventure", width / 2, height / 2 - 100); // 稍微往上移騰出空間
  
  textSize(30);
  drawingContext.shadowBlur = 0;
  fill(frameCount % 60 < 30 ? '#98f5e1' : 255);
  text("Click to Start", width / 2, height / 2);
  
  // 新增遊戲規則說明
  textSize(22);
  fill(200, 200, 255); // 柔和的淡藍白色
  textLeading(35); // 增加行距讓多行文字更好閱讀
  text("【遊戲規則】\n點擊畫面發射爪子抓取星星\n越小的星星基礎分數越高！\n粉色 (x5) 和粉紫色 (x3) 星星分數倍率更高！\n連續抓取高分星星可累積連擊並獲得額外時間獎勵！\n抓到大星星時它會掙扎逃跑，請快速點擊滑鼠拉回！", width / 2, height / 2 + 150);
  pop();
}

function drawGameOverScreen() {
  // === 煙火更新與繪製 (畫在文字後方) ===
  if (frameCount % 20 === 0 || random() < 0.05) { // 隨機產生煙火
    fireworks.push(new Firework());
  }
  for (let i = fireworks.length - 1; i >= 0; i--) {
    fireworks[i].update();
    fireworks[i].display();
    if (fireworks[i].isDead()) {
      fireworks.splice(i, 1);
    }
  }

  push();
  textAlign(CENTER, CENTER);
  
  // 依據分數給予不同評語
  let rating = "";
  if (score >= 30000) rating = "S 級：抓星大師！🏆";
  else if (score >= 15000) rating = "A 級：表現出色！⭐";
  else if (score >= 5000) rating = "B 級：做得好！👍";
  else rating = "C 級：繼續努力！💪";
  
  fill('#ffcfd2');
  textSize(70);
  textStyle(BOLD);
  drawingContext.shadowBlur = 20;
  drawingContext.shadowColor = '#ffcfd2';
  text("Game Over", width / 2, height / 2 - 80);
  
  textSize(35);
  fill(255);
  drawingContext.shadowBlur = 0;
  text("Final Score: " + score, width / 2, height / 2 + 10);
  
  textSize(30);
  fill('#fde4cf');
  text("Max Combo: " + maxComboCount, width / 2, height / 2 + 60);
  
  // 重玩按鈕
  let retryBtnW = 220;
  let retryBtnH = 65;
  let retryBtnX = width / 2 - retryBtnW / 2;
  let retryBtnY = height / 2 + 100;
  
  fill(frameCount % 60 < 30 ? '#90dbf4' : '#a3c4f3');
  stroke(50);
  strokeWeight(4);
  rect(retryBtnX, retryBtnY, retryBtnW, retryBtnH, 15);
  
  textSize(28);
  fill(0);
  noStroke();
  text("Click to Retry", width / 2, retryBtnY + retryBtnH / 2 + 2);
  
  // 繪製評語
  textSize(40);
  fill('#98f5e1');
  text(rating, width / 2, height / 2 - 160);
  pop();
}

function mousePressed() {
  if (gameState === 'START') {
    startGame();
  } else if (gameState === 'GAMEOVER') {
    let retryBtnW = 220;
    let retryBtnH = 65;
    let retryBtnX = width / 2 - retryBtnW / 2;
    let retryBtnY = height / 2 + 100;
    // 確認是否點擊到重玩按鈕
    if (mouseX >= retryBtnX && mouseX <= retryBtnX + retryBtnW &&
        mouseY >= retryBtnY && mouseY <= retryBtnY + retryBtnH) {
      startGame();
    }
  } else if (gameState === 'PLAYING') {
    let btnW = 120;
    let btnH = 45;
    let btnX = width - btnW - 20;
    let btnY = height - btnH - 20;
    // 判斷是否點擊到右下角暫停按鈕
    if (mouseX >= btnX && mouseX <= btnX + btnW && mouseY >= btnY && mouseY <= btnY + btnH) {
      isPaused = !isPaused;
      if (!isPaused) lastSecondTime = millis(); // 避免解除暫停時瞬間扣除時間
      return;
    }
    
    if (isPaused) return; // 暫停狀態下無法操作夾子
    
    if (claw.state === 'SWING') claw.state = 'SHOOT';
    else if (claw.state === 'STRUGGLE' && claw.caughtStar && claw.caughtStar.size >= 55) {
      // 每次點擊將對抗掙扎，並把星星拉回一段距離 (大幅增強玩家點擊拉回的力度)
      claw.len -= 70; 
    }
  }
}

// 確保全螢幕並支援視窗縮放
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// 星星類別
class Star {
  constructor() {
    this.size = random(30, 80); // 隨機大小
    this.x = random(this.size, width - this.size); // 隨機 X 位置
    this.y = random(250 + this.size, height - this.size); // 隨機 Y 位置，避開飛船區域
    
    let type = random(starTypes); // 隨機抽出一種星星屬性
    this.color = type.color; 
    this.mult = type.mult; // 紀錄該星星的分數倍率
    
    // 隨機移動速度
    this.vx = random(-1.5, 1.5);
    this.vy = random(-1.5, 1.5);
    
    // 確保速度不為 0
    if (this.vx === 0) this.vx = 1;
    if (this.vy === 0) this.vy = 1;
    
    // 旋轉相關變數
    this.rotation = random(TWO_PI);
    this.rotationSpeed = 0;
    
    // 被抓到的狀態
    this.isCaught = false;
    
    // 殘影粒子尾巴
    this.trail = [];
  }
  
  update() {
    if (this.isCaught) {
      this.x = width / 2 + sin(claw.angle) * claw.len;
      this.y = spaceship.y + cos(claw.angle) * claw.len + this.size * 0.3;
      return; // 被抓到時停止原本的物理移動
    }

    // 計算星星與滑鼠的距離，若太近則產生逃離的推力 (恢復受驚嚇逃跑特效)
    let d = dist(this.x, this.y, mouseX, mouseY);
    if (d < this.size + 60 && gameState === 'PLAYING') {
      let escapeAngle = atan2(this.y - mouseY, this.x - mouseX);
      this.vx += cos(escapeAngle) * 1.5; // 往反方向加速
      this.vy += sin(escapeAngle) * 1.5;
      
      // 逃跑時產生殘影粒子
      this.trail.push({
        x: this.x + random(-10, 10), 
        y: this.y + random(-10, 10),
        life: 255, 
        size: random(this.size * 0.2, this.size * 0.4) 
      });
    } else {
      // 若不在驚嚇範圍且速度過快，則加上些微摩擦力讓其慢慢恢復平緩飄浮
      let speed = sqrt(this.vx * this.vx + this.vy * this.vy);
      if (speed > 3) {
        this.vx *= 0.95;
        this.vy *= 0.95;
      }
    }
    
    // 限制最高極速，避免星星飛得太誇張
    let currentSpeed = sqrt(this.vx * this.vx + this.vy * this.vy);
    if (currentSpeed > 12) {
      this.vx = (this.vx / currentSpeed) * 12;
      this.vy = (this.vy / currentSpeed) * 12;
    }

    // 根據速度更新位置
    this.x += this.vx;
    this.y += this.vy;
    
    // 碰到邊界時反彈
    if (this.x < this.size || this.x > width - this.size) {
      this.x = constrain(this.x, this.size, width - this.size); // 防止卡在邊界外
      this.vx *= -1;
      this.rotationSpeed = random(-0.5, 0.5); // 碰到邊界時產生旋轉速度
    }
    let topBoundary = 250 + this.size; // 防止飛到太上面
    if (this.y < topBoundary || this.y > height - this.size) {
      this.y = constrain(this.y, topBoundary, height - this.size); 
      this.vy *= -1;
      this.rotationSpeed = random(-0.5, 0.5); // 碰到邊界時產生旋轉速度
    }
    
    // 更新旋轉角度，並加上摩擦力讓旋轉慢慢平息
    this.rotation += this.rotationSpeed;
    this.rotationSpeed *= 0.95;
    
    // 更新殘影粒子狀態
    for (let i = this.trail.length - 1; i >= 0; i--) {
      let p = this.trail[i];
      p.life -= 15; // 粒子逐漸變透明
      p.size *= 0.95; // 粒子逐漸變小
      if (p.life <= 0) {
        this.trail.splice(i, 1); 
      }
    }
  }
  
  display() {
    // 計算星星與滑鼠的距離，太近或被抓到時都會產生驚嚇表情
    let d = dist(this.x, this.y, mouseX, mouseY);
    let isScared = this.isCaught || d < this.size + 60; 
    
    // 繪製殘影粒子 (畫在最底層)
    noStroke();
    for (let p of this.trail) {
      let c = color(this.color); 
      c.setAlpha(p.life * 0.6);  
      fill(c); 
      ellipse(p.x, p.y, p.size);
    }
    
    push();
    translate(this.x, this.y);
    if (!this.isCaught) rotate(this.rotation); 
    
    // === 繪製圓潤的星星本體 ===
    fill(this.color);
    stroke(this.color);
    strokeWeight(this.size * 0.2); // 利用粗邊框搭配 ROUND，創造出圓潤邊角的星星
    strokeJoin(ROUND); 
    this.drawStar(0, 0, this.size * 0.45, this.size * 0.8, 5);
    
    // === 繪製五官 ===
    let eyeOffsetX = this.size * 0.2;
    let eyeOffsetY = -this.size * 0.05;
    let eyeW = this.size * 0.3;
    let eyeH = this.size * 0.3;
    
    if (isScared) {
      // ===== 驚嚇狀態 =====
      
      fill(255);
      stroke(0);
      strokeWeight(2);
      ellipse(-eyeOffsetX, eyeOffsetY - this.size * 0.05, eyeW * 1.1, eyeH * 1.5);
      ellipse(eyeOffsetX, eyeOffsetY - this.size * 0.05, eyeW * 1.1, eyeH * 1.5);
      
      // 驚嚇的微小瞳孔，並看著上方的飛船
      fill(0);
      noStroke();
      let pupilOffset = eyeW * 0.3; 
      ellipse(-eyeOffsetX, eyeOffsetY - this.size * 0.05 - pupilOffset, eyeW * 0.25, eyeH * 0.25);
      ellipse(eyeOffsetX, eyeOffsetY - this.size * 0.05 - pupilOffset, eyeW * 0.25, eyeH * 0.25);
      
      // 嚇到張開的嘴巴 (O型嘴)
      fill(0);
      ellipse(0, this.size * 0.3, this.size * 0.2, this.size * 0.25);
      
    } else {
      // ===== 正常狀態 =====
      
      // 正常的眼睛
      fill(255);
      stroke(0);
      strokeWeight(2);
      ellipse(-eyeOffsetX, eyeOffsetY, eyeW, eyeH);
      ellipse(eyeOffsetX, eyeOffsetY, eyeW, eyeH);
      
      // 正常的圓形眼球看前方
      fill(0);
      noStroke();
      let px = cos(this.rotation) * 2;
      let py = sin(this.rotation) * 2;
      ellipse(-eyeOffsetX + px, eyeOffsetY + py, eyeW * 0.5, eyeH * 0.5);
      ellipse(eyeOffsetX + px, eyeOffsetY + py, eyeW * 0.5, eyeH * 0.5);
      
      // 圓弧笑臉
      noFill();
      stroke(0);
      strokeWeight(this.size * 0.03);
      arc(0, this.size * 0.15, this.size * 0.3, this.size * 0.2, 0, PI);
    }
    
    pop();
  }
  
  // 繪製五角星形的演算法
  drawStar(x, y, radius1, radius2, npoints) {
    let angle = TWO_PI / npoints;
    let halfAngle = angle / 2.0;
    beginShape();
    // 將起始角度轉向正上方
    for (let a = -PI / 2; a < TWO_PI - PI / 2; a += angle) {
      let sx = x + cos(a) * radius2;
      let sy = y + sin(a) * radius2;
      vertex(sx, sy);
      sx = x + cos(a + halfAngle) * radius1;
      sy = y + sin(a + halfAngle) * radius1;
      vertex(sx, sy);
    }
    endShape(CLOSE);
  }
}

// 背景閃爍小光點類別
class BackgroundStar {
  constructor() {
    this.x = random(width);
    this.y = random(height);
    this.size = random(1.5, 3.5); // 隨機小尺寸
    this.alpha = random(50, 255); // 隨機初始透明度
    this.alphaChange = random(1, 3) * (random() > 0.5 ? 1 : -1); // 隨機閃爍速度與方向
  }
  
  update() {
    this.alpha += this.alphaChange;
    // 當透明度達上下限時，反轉閃爍方向，營造呼吸燈般的閃爍感
    if (this.alpha <= 20 || this.alpha >= 255) {
      this.alphaChange *= -1;
    }
  }
  
  display() {
    noStroke();
    fill(255, this.alpha);
    ellipse(this.x, this.y, this.size);
  }
}

// 時鐘道具類別 (繼承自 Star，擁有相同的物理與殘影特效)
class ClockItem extends Star {
  constructor() {
    super(); // 呼叫父類別(Star)的建構子，取得隨機位置與速度
    this.isClock = true;
    this.size = 45; 
    this.color = '#90dbf4'; // 使用柔和的水藍色外框
    this.mult = 0; // 不計分
  }
  
  display() {
    // 計算與滑鼠的距離，太近或被抓到時產生驚嚇效果
    let d = dist(this.x, this.y, mouseX, mouseY);
    let isScared = this.isCaught || d < this.size + 60; 
    
    // 繪製殘影粒子 (畫在最底層)
    noStroke();
    for (let p of this.trail) {
      let c = color(this.color); 
      c.setAlpha(p.life * 0.6);  
      fill(c); 
      ellipse(p.x, p.y, p.size);
    }
    
    push();
    translate(this.x, this.y);
    if (!this.isCaught) rotate(this.rotation); 
    
    // === 繪製時鐘本體 ===
    // 兩個鬧鐘鈴鐺
    fill('#ffcfd2');
    stroke(50);
    strokeWeight(3);
    arc(-this.size * 0.35, -this.size * 0.35, this.size * 0.4, this.size * 0.4, PI, TWO_PI);
    arc(this.size * 0.35, -this.size * 0.35, this.size * 0.4, this.size * 0.4, PI, TWO_PI);
    
    // 時鐘圓形主體
    fill(255);
    stroke(this.color);
    strokeWeight(this.size * 0.15);
    strokeJoin(ROUND);
    ellipse(0, 0, this.size, this.size);
    
    // 時鐘刻度與指針
    stroke(50);
    strokeCap(ROUND);
    strokeWeight(2);
    line(0, 0, 0, -this.size * 0.25); // 分針
    strokeWeight(3);
    line(0, 0, this.size * 0.15, 0);  // 時針
    
    // 中心點
    noStroke();
    fill(50);
    ellipse(0, 0, 6, 6);
    
    if (isScared) {
      // 驚嚇時的流汗特效
      fill('#90dbf4');
      ellipse(-this.size * 0.4, -this.size * 0.2, 6, 10);
    }
    
    pop();
  }
}

// ===== 煙火與粒子類別 (用於結算畫面) =====
class Particle {
  constructor(x, y, col) {
    this.x = x;
    this.y = y;
    this.color = col;
    let angle = random(TWO_PI);
    let speed = random(2, 10);
    this.vx = cos(angle) * speed;
    this.vy = sin(angle) * speed;
    this.life = 255;
  }
  
  update() {
    this.vx *= 0.92; // 摩擦力
    this.vy *= 0.92;
    this.vy += 0.1;  // 微弱的重力往下掉
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 4;  // 淡出速度
  }
  
  display() {
    noStroke();
    let c = color(this.color);
    c.setAlpha(this.life);
    fill(c);
    ellipse(this.x, this.y, 6, 6);
  }
}

class Firework {
  constructor() {
    this.x = random(width * 0.1, width * 0.9);
    this.y = random(height * 0.1, height * 0.6);
    this.particles = [];
    this.color = random(starTypes).color; // 隨機使用馬卡龍色系
    for (let i = 0; i < 60; i++) {
      this.particles.push(new Particle(this.x, this.y, this.color));
    }
  }
  update() { for (let p of this.particles) p.update(); }
  display() { for (let p of this.particles) p.display(); }
  isDead() { return this.particles[0] && this.particles[0].life <= 0; }
}