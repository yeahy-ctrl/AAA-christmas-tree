param([Parameter(Mandatory=$true)][string]$Source,[Parameter(Mandatory=$true)][string]$OutputBase)
$ErrorActionPreference = 'Stop'
# Local container conversion, using only .NET. Source file is read-only.
# Format reference: https://github.com/Calvin-Vollerei/ncmdump-local
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
public static class NoelAudioImport {
 public static string ConvertFile(string source,string outputBase) {
  using(var input=new BinaryReader(File.OpenRead(source))) {
   if(Encoding.ASCII.GetString(input.ReadBytes(8))!="CTENFDAM")throw new InvalidDataException("Not an NCM container");
   input.ReadUInt16();
   uint keyLength=input.ReadUInt32();
   if(keyLength==0||keyLength>4096)throw new InvalidDataException("Invalid key length");
   byte[] encrypted=input.ReadBytes((int)keyLength);
   for(int i=0;i<encrypted.Length;i++)encrypted[i]^=0x64;
   byte[] key;
   using(var aes=Aes.Create()) {
    aes.Mode=CipherMode.ECB;aes.Padding=PaddingMode.PKCS7;
    aes.Key=Encoding.ASCII.GetBytes("hzHRAmso5kInbaxW");
    using(var decryptor=aes.CreateDecryptor())key=decryptor.TransformFinalBlock(encrypted,0,encrypted.Length);
   }
   if(key.Length<=17||Encoding.ASCII.GetString(key,0,17)!="neteasecloudmusic")throw new InvalidDataException("Unsupported NCM key");
   byte[] box=new byte[256];for(int i=0;i<256;i++)box[i]=(byte)i;
   int j=0;
   for(int i=0;i<256;i++) {j=(j+box[i]+key[17+i%(key.Length-17)])&255;byte swap=box[i];box[i]=box[j];box[j]=swap;}
   uint metadataLength=input.ReadUInt32();
   if(metadataLength>input.BaseStream.Length-input.BaseStream.Position)throw new InvalidDataException("Invalid metadata length");
   input.BaseStream.Seek(metadataLength,SeekOrigin.Current);
   input.ReadUInt32();input.ReadByte();
   uint imageCapacity=input.ReadUInt32(),imageLength=input.ReadUInt32();
   if(imageLength>imageCapacity||imageCapacity>input.BaseStream.Length-input.BaseStream.Position)throw new InvalidDataException("Invalid image length");
   input.BaseStream.Seek(imageCapacity,SeekOrigin.Current);
   long remaining=input.BaseStream.Length-input.BaseStream.Position;
   if(remaining<16||remaining>100*1024*1024)throw new InvalidDataException("Invalid audio length");
   byte[] data=input.ReadBytes((int)remaining),mask=new byte[256];
   for(int i=0;i<256;i++){int a=(i+1)&255;mask[i]=box[(box[a]+box[(box[a]+a)&255])&255];}
   for(int i=0;i<data.Length;i++)data[i]^=mask[i&255];
   string signature=Encoding.ASCII.GetString(data,0,4),extension;
   if(signature=="fLaC")extension=".flac";
   else if(signature.StartsWith("ID3")||(data[0]==255&&(data[1]&224)==224))extension=".mp3";
   else throw new InvalidDataException("Unrecognized audio payload; no output written");
   string path=Path.GetFullPath(outputBase+extension);
   Directory.CreateDirectory(Path.GetDirectoryName(path));
   using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write))output.Write(data,0,data.Length);
   return path;
  }
 }
}
'@
[NoelAudioImport]::ConvertFile($Source,$OutputBase)
