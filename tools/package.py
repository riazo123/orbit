import zipfile, os, hashlib

os.chdir("/opt/data/orbit")
files = ["index.html", "style.css", "manifest.webmanifest", "sw.js", "icon.svg",
         "README.md", "CREDITS.md", ".gitignore"]
files += sorted("js/" + f for f in os.listdir("js"))
files += sorted("tests/" + f for f in os.listdir("tests"))

with zipfile.ZipFile("orbit-2027-v1.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in files:
        z.write(p, "orbit-2027/" + p)

size = os.path.getsize("orbit-2027-v1.zip")
print("entries:", len(files), "| bytes:", size)
print("md5:", hashlib.md5(open("orbit-2027-v1.zip", "rb").read()).hexdigest())
