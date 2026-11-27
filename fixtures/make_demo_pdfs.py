"""Regenerate small, entirely fictional, uncompressed text-layer PDFs."""
from pathlib import Path


def make_pdf(pages):
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"",
               b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    children = []
    for lines in pages:
        number = len(objects) + 1
        children.append(f"{number} 0 R")
        objects.append(f"""<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]
            /Resources << /Font << /F1 3 0 R >> >> /Contents {number + 1} 0 R >>""".encode())
        commands = ["BT /F1 13 Tf 54 738 Td 22 TL"]
        for line in lines:
            line = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            commands.append(f"({line}) Tj T*")
        commands.append("ET")
        stream = "\n".join(commands).encode("ascii")
        objects.append(f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream")
    objects[1] = f"<< /Type /Pages /Kids [{' '.join(children)}] /Count {len(children)} >>".encode()
    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(len(pdf))
        pdf += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(pdf)
    pdf += f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode()
    for offset in offsets[1:]:
        pdf += f"{offset:010d} 00000 n \n".encode()
    pdf += f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(pdf)


def prescription(*lines):
    return ["PARCHI  /  FICTIONAL DEMONSTRATION ONLY", "",
            "Document type: Prescription", "Patient: Dev Rao", "Facility: Maple Family Clinic",
            "Condition: BP", *lines]


if __name__ == "__main__":
    records = {
        "rx-27": prescription("Date: 2026-11-27", "Medication: Medicine A", "Action: Continue",
                              "Instructions: Continue Medicine A", "Follow-up: 12 December 2026"),
        "rx-28": prescription("Date: 2026-11-28", "Medication: Medicine B", "Action: Unclear",
                              "Instructions: Remaining note illegible"),
        "demo-upload": prescription("Date: 2026-11-29", "Medication: Medicine A", "Action: Continue",
                                    "Clinician: Demo Clinician One", "Instructions: Continue Medicine A",
                                    "Follow-up: 16 December 2026"),
        "demo-ambiguous": prescription("Date: 2026-11-30", "Medication: Medicine Q", "Action: Unknown",
                                       "Instructions: Change note is incomplete"),
        "demo-clarification": prescription("Date: 2026-12-01", "Medication: Medicine B", "Action: Replace",
                                           "Replaces: Medicine A", "Clinician: Demo Clinician One",
                                           "Instructions: Replace Medicine A with Medicine B"),
    }
    destination = Path(__file__).with_name("documents")
    destination.mkdir(exist_ok=True)
    for key, lines in records.items():
        (destination / f"{key}.pdf").write_bytes(make_pdf([lines]))
