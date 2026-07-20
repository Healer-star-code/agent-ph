#!/usr/bin/env python3
"""Parse Android binary AXML (AndroidManifest.xml inside APK) and print as readable XML.

Usage:
    python parse-axml.py <path-to-apk>
    python parse-axml.py <path-to-AndroidManifest.xml>  # extracted binary

Extracts AndroidManifest.xml from APK if given an .apk file, parses the binary
AXML format, and prints the manifest as indented XML.

Key use: verify that Expo config plugins actually wrote attributes into the
built manifest (e.g. usesCleartextTraffic=true, windowSoftInputMode=adjustResize).
"""
import struct
import sys
import zipfile

RES_STRING_POOL_TYPE = 0x0001
RES_XML_TYPE = 0x0003
RES_XML_START_ELEMENT_TYPE = 0x0102
RES_XML_END_ELEMENT_TYPE = 0x0103
RES_XML_RESOURCE_MAP_TYPE = 0x0180

TYPE_STRING = 0x03
TYPE_INT_BOOL = 0x12
TYPE_INT_DEC = 0x10
TYPE_INT_HEX = 0x11
TYPE_REFERENCE = 0x01

# Android framework resource IDs for common manifest attributes.
# When aapt2 compiles the manifest, it replaces attribute name strings with
# these resource IDs (leaving the string pool entry empty). This map resolves
# them back to readable names.
RES_ID_TO_NAME = {
    0x01010001: "allowBackup", 0x01010002: "debuggable",
    0x01010003: "versionCode", 0x01010004: "versionName",
    0x01010005: "minSdkVersion", 0x01010006: "targetSdkVersion",
    0x0101000C: "label", 0x0101000D: "icon", 0x0101000F: "logo",
    0x01010010: "name", 0x01010012: "permission",
    0x01010013: "readPermission", 0x01010014: "writePermission",
    0x01010015: "enabled", 0x01010016: "exported", 0x01010017: "process",
    0x01010018: "taskAffinity", 0x0101001D: "excludeFromRecents",
    0x0101001E: "allowTaskReparenting", 0x0101001F: "noHistory",
    0x01010020: "configChanges", 0x01010021: "windowSoftInputMode",
    0x01010022: "launchMode", 0x01010023: "screenOrientation",
    0x01010024: "theme", 0x01010027: "uiOptions",
    0x0101021B: "windowSoftInputMode",
    0x0101026B: "usesCleartextTraffic",
    0x01010270: "networkSecurityConfig",
    0x0101054A: "resizeableActivity",
    0x0101055A: "appComponentFactory",
    0x0101057B: "requestLegacyExternalStorage",
}


def u16(data, off):
    return struct.unpack_from("<H", data, off)[0]

def u32(data, off):
    return struct.unpack_from("<I", data, off)[0]

def s32(data, off):
    return struct.unpack_from("<i", data, off)[0]


def parse_string_pool(data, start):
    string_count = u32(data, start + 8)
    flags = u32(data, start + 16)
    strings_start = u32(data, start + 20)
    is_utf8 = bool(flags & (1 << 8))

    offsets = [u32(data, start + 28 + i * 4) for i in range(string_count)]
    abs_start = start + strings_start
    strings = []
    for off in offsets:
        p = abs_start + off
        if is_utf8:
            n = data[p]
            if n & 0x80:
                n = ((n & 0x7F) << 8) | data[p + 1]; p += 2
            else:
                p += 1
            nb = data[p]
            if nb & 0x80:
                nb = ((nb & 0x7F) << 8) | data[p + 1]; p += 2
            else:
                p += 1
            strings.append(data[p:p + nb].decode("utf-8", errors="replace"))
        else:
            n = u16(data, p); p += 2
            if n & 0x8000:
                n = ((n & 0x7FFF) << 16) | u16(data, p); p += 2
            strings.append(data[p:p + n * 2].decode("utf-16-le", errors="replace"))
    return strings


def parse_resource_map(data, start):
    chunk_size = u32(data, start + 4)
    # Array of uint32 starting at start + 8
    count = (chunk_size - 8) // 4
    return [u32(data, start + 8 + i * 4) for i in range(count)]


def resolve_attr_name(name_idx, ns_idx, strings, resource_map):
    """Resolve attribute name from string pool or resource map."""
    raw_name = strings[name_idx] if 0 <= name_idx < len(strings) else ""

    if not raw_name and resource_map and 0 <= name_idx < len(resource_map):
        res_id = resource_map[name_idx]
        raw_name = RES_ID_TO_NAME.get(res_id, f"@0x{res_id:08x}")

    if not raw_name:
        raw_name = f"?{name_idx}"

    # Prefix with namespace
    if ns_idx != -1 and 0 <= ns_idx < len(strings):
        ns = strings[ns_idx]
        if "android" in ns:
            return f"android:{raw_name}"
        if ns:
            return f"{ns}:{raw_name}"
    return raw_name


def format_value(tv_type, tv_data, raw_idx, strings):
    if tv_type == TYPE_STRING and 0 <= raw_idx < len(strings):
        return f'"{strings[raw_idx]}"'
    if tv_type == TYPE_INT_BOOL:
        return "true" if tv_data != 0 else "false"
    if tv_type == TYPE_INT_DEC:
        return str(tv_data)
    if tv_type == TYPE_INT_HEX:
        return f"0x{tv_data:08x}"
    if tv_type == TYPE_REFERENCE:
        return f"@0x{tv_data:08x}"
    return f"(type=0x{tv_type:02x} data=0x{tv_data:08x})"


def parse_axml(data):
    assert u16(data, 0) == RES_XML_TYPE, "not AXML"
    pos = u16(data, 2)  # file header size
    strings = []
    resource_map = []
    lines = []
    indent = 0

    while pos < len(data):
        chunk_type = u16(data, pos)
        chunk_size = u32(data, pos + 4)
        if chunk_size == 0:
            break

        if chunk_type == RES_STRING_POOL_TYPE:
            strings = parse_string_pool(data, pos)
        elif chunk_type == RES_XML_RESOURCE_MAP_TYPE:
            resource_map = parse_resource_map(data, pos)
        elif chunk_type == RES_XML_START_ELEMENT_TYPE:
            header_size = u16(data, pos + 2)  # typically 16
            name_idx = s32(data, pos + 20)    # element name
            # attributeStart is offset from ResXMLTree_attrExt struct (at pos+headerSize)
            attr_start = u16(data, pos + 24)
            attr_count = u16(data, pos + 28)

            attr_pos = pos + header_size + attr_start

            name = strings[name_idx] if 0 <= name_idx < len(strings) else f"?{name_idx}"

            attrs = []
            for _ in range(attr_count):
                a_ns = s32(data, attr_pos)
                a_name = s32(data, attr_pos + 4)
                a_raw = s32(data, attr_pos + 8)
                tv_type = data[attr_pos + 15]
                tv_data = u32(data, attr_pos + 16)
                attr_pos += 20

                attr_name = resolve_attr_name(a_name, a_ns, strings, resource_map)
                val = format_value(tv_type, tv_data, a_raw, strings)
                attrs.append((attr_name, val))

            line = "  " * indent + f"<{name}"
            if attrs:
                line += " " + " ".join(f'{n}={v}' for n, v in attrs)
            line += ">"
            lines.append(line)
            indent += 1
        elif chunk_type == RES_XML_END_ELEMENT_TYPE:
            name_idx = s32(data, pos + 20)
            name = strings[name_idx] if 0 <= name_idx < len(strings) else "?"
            indent = max(0, indent - 1)
            lines.append("  " * indent + f"</{name}>")

        pos += chunk_size

    return "\n".join(lines)


def main():
    if len(sys.argv) < 2:
        print("Usage: parse-axml.py <apk-or-manifest.xml>", file=sys.stderr)
        sys.exit(1)
    path = sys.argv[1]
    if path.endswith(".apk"):
        with zipfile.ZipFile(path) as z:
            data = z.read("AndroidManifest.xml")
    else:
        with open(path, "rb") as f:
            data = f.read()
    print(parse_axml(data))


if __name__ == "__main__":
    main()
