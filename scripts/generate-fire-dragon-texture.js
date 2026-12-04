import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const size = 128;
const shadow = [35,29,31], dark=[75,38,35], red=[142,47,34], ember=[220,70,38], gold=[255,177,57], belly=[107,47,38];

function crc32(buffer){let crc=0xffffffff;for(const byte of buffer){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),checksum=Buffer.alloc(4);length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,checksum]);}

function pixel(x,y){const tx=x%8,ty=(y+(Math.floor(x/8)%2)*3)%8;let color=y>=88&&y<=111?belly:dark;if(tx===0||ty===0)color=shadow;else if(tx===2&&ty===2)color=red;else if(tx===3&&ty===2)color=ember;else if((x*13+y*7)%97===0)color=gold;if(y>=16&&y<=31&&((x+Math.floor(y/3)*5)%24<3))color=(y+x)%3===0?[255,220,132]:gold;if((x*17+y*29)%173===0)color=gold;return color;}

const rows=[];for(let y=0;y<size;y++){const row=Buffer.alloc(1+size*4);row[0]=0;for(let x=0;x<size;x++){const [r,g,b]=pixel(x,y),i=1+x*4;row[i]=r;row[i+1]=g;row[i+2]=b;row[i+3]=255;}rows.push(row);}
const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(Buffer.concat(rows))),chunk("IEND",Buffer.alloc(0))]);
const output=path.join(root,"bedrock/resource_pack/textures/entity/dragon_fire.png");await mkdir(path.dirname(output),{recursive:true});await writeFile(output,png);console.log(`Generated ${output} (${size}x${size})`);
