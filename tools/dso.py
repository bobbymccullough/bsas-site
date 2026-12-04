import json, re, sys
d = json.load(open(sys.argv[1]))
TYPE = {"s":"galaxy","i":"galaxy","e":"galaxy","sfr":"nebula","rn":"nebula","snr":"nebula","pn":"planetary","gc":"globular","oc":"open"}
NAMES = {"M2":"","M4":"","M7":"Ptolemy Cluster","M6":"Butterfly Cluster","M11":"Wild Duck Cluster","M13":"Great Hercules Cluster","M22":"","M15":"","M44":"Beehive Cluster","M45":"Pleiades","M41":"","M35":"","M3":"","M5":"","M92":"","M36":"","M37":"","M38":"","M52":"","M103":"","M34":"","M39":"","M47":"","M46":"","M48":"","M93":"","M50":"Heart-Shaped Cluster","M67":"","M23":"","M25":"","M21":"","M18":"","M29":"","M26":"","M71":"","M56":"","M10":"","M12":"","M14":"","M9":"","M19":"","M62":"","M28":"","M54":"","M55":"","M69":"","M70":"","M75":"","M72":"","M30":"","M53":"","M68":"","M79":"","M80":"","M107":""}
def dim(s):
    m = re.findall(r"[\d.]+", s or "")
    return float(m[0]) if m else 5
out = []
for f in d["features"]:
    p = f["properties"]; t = TYPE.get(p["type"])
    if not t: continue
    ra, dec = f["geometry"]["coordinates"]
    ra = ra % 360
    name = p["alt"] or NAMES.get(p["name"], "")
    name = name.replace("Blackeye","Black Eye")
    out.append([p["name"], name, t, round(ra,3), round(dec,3), p["mag"], dim(p["dim"])])
# Showpiece Caldwell objects (J2000; coordinates and magnitudes from standard catalogs)
def ra(h,m): return round((h + m/60)*15, 3)
def de(d,m): return round(d + (m/60 if d>=0 else -m/60), 3)
C = [
 ["C14","Double Cluster","open",ra(2,20.5),de(57,8),4.3,60],
 ["C41","Hyades","open",ra(4,27),de(15,52),0.5,330],
 ["C13","Owl Cluster","open",ra(1,19.1),de(58,20),6.4,13],
 ["C28","NGC 752","open",ra(1,57.8),de(37,41),5.7,50],
 ["C10","NGC 663","open",ra(1,46),de(61,15),7.1,16],
 ["C64","Tau Canis Majoris Cluster","open",ra(7,18.8),de(-24,57),4.1,8],
 ["C50","Rosette Cluster","open",ra(6,32.4),de(4,52),4.8,24],
 ["C58","NGC 2360","open",ra(7,17.7),de(-15,38),7.2,13],
 ["C39","Eskimo Nebula","planetary",ra(7,29.2),de(20,55),9.1,0.7],
 ["C55","Saturn Nebula","planetary",ra(21,4.2),de(-11,22),8.0,0.6],
 ["C22","Blue Snowball","planetary",ra(23,25.9),de(42,33),8.3,0.5],
 ["C6","Cat's Eye Nebula","planetary",ra(17,58.6),de(66,38),8.1,0.4],
 ["C15","Blinking Planetary","planetary",ra(19,44.8),de(50,31),8.8,0.5],
 ["C59","Ghost of Jupiter","planetary",ra(10,24.8),de(-18,38),7.8,0.7],
 ["C63","Helix Nebula","planetary",ra(22,29.6),de(-20,50),7.3,16],
 ["C65","Sculptor Galaxy","galaxy",ra(0,47.6),de(-25,17),7.1,27],
 ["C38","Needle Galaxy","galaxy",ra(12,36.3),de(25,59),9.6,15],
 ["C32","Whale Galaxy","galaxy",ra(12,42.1),de(32,32),9.2,15],
 ["C7","NGC 2403","galaxy",ra(7,36.9),de(65,36),8.4,18],
 ["C53","Spindle Galaxy","galaxy",ra(10,5.2),de(-7,43),8.9,7],
 ["C30","NGC 7331","galaxy",ra(22,37.1),de(34,25),9.5,10],
]
out += C
js = ("/* Deep-sky targets for Tonight's Sky: all Messier objects plus showpiece Caldwell objects.\n"
      "   Fields: id, common name, type, RA (degrees, J2000), Dec (degrees, J2000), magnitude, size (arcmin).\n"
      "   Messier data from d3-celestial by Olaf Frohn (BSD-3-Clause licence). */\n"
      "window.BSAS_DSO = [\n" + ",\n".join(json.dumps(o, ensure_ascii=False) for o in out) + "\n];\n")
open(sys.argv[2], "w").write(js)
print(len(out))
