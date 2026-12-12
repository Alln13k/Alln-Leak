export async function card(member, color) {
  const { createCanvas, loadImage } = await import("@napi-rs/canvas");
  const canvas = createCanvas(960, 320),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = color || "#181818";
  ctx.fillRect(0, 0, 960, 320);
  const gradient = ctx.createLinearGradient(0, 0, 960, 0);
  gradient.addColorStop(0, "#0004");
  gradient.addColorStop(1, "#000e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 960, 320);
  ctx.strokeStyle = "#ffffff25";
  for (let i = 0; i < 38; i++) {
    ctx.beginPath();
    ctx.arc(830, 380, 100 + i * 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  const avatar = await loadImage(
    member.user.displayAvatarURL({ extension: "png", size: 256 }),
  );
  ctx.save();
  ctx.beginPath();
  ctx.arc(155, 160, 103, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(avatar, 52, 57, 206, 206);
  ctx.restore();
  ctx.fillStyle = "white";
  ctx.shadowColor = "black";
  ctx.shadowBlur = 6;
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("BIENVENUE  /  " + member.guild.name, 300, 105, 600);
  ctx.font = "bold 58px sans-serif";
  ctx.fillText(member.displayName || member.user.username, 300, 180, 600);
  ctx.font = "26px sans-serif";
  ctx.fillText("Membre n° " + member.guild.memberCount, 300, 235);
  return { attachment: await canvas.encode("png"), name: "bienvenue.png" };
}
