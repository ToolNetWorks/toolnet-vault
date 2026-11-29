export class ProtobufReader {
  private offset = 0;

  constructor(
    private readonly bytes: Uint8Array,
  ) {}

  get done(): boolean {
    return this.offset === this.bytes.length;
  }

  readVarint(): bigint {
    let result = BigInt(0);

    for (let i = 0; i < 10; i++) {
      if (this.offset >= this.bytes.length) {
        throw new Error("Truncated protobuf");
      }

      const byte = this.bytes[this.offset++];

      if (i === 9 && byte > 1) {
        throw new Error("Invalid varint");
      }

      result |= BigInt(byte & 127) << BigInt(i * 7);

      if ((byte & 128) === 0) {
        return result;
      }
    }

    throw new Error("Invalid varint");
  }

  readNumber(): number {
    const value = this.readVarint();

    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("Number exceeds safe range");
    }

    return Number(value);
  }

  readTag(): {
    field: number;
    wire: number;
  } {
    const value = this.readNumber();

    const field = Math.floor(value / 8);
    const wire = value % 8;

    if (field < 1 || field > 536870911) {
      throw new Error("Invalid protobuf field");
    }

    return { field, wire };
  }

  readBytes(): Uint8Array {
    const length = this.readNumber();

    if (length > this.bytes.length - this.offset) {
      throw new Error("Invalid protobuf length");
    }

    const result = this.bytes.subarray(
      this.offset,
      this.offset + length,
    );

    this.offset += length;

    return result;
  }

  readString(): string {
    return new TextDecoder(
      "utf-8",
      { fatal: true },
    ).decode(this.readBytes());
  }

  private advance(length: number): void {
    if (length > this.bytes.length - this.offset) {
      throw new Error("Truncated protobuf");
    }

    this.offset += length;
  }

  skip(wire: number): void {
    switch (wire) {
      case 0:
        this.readVarint();
        return;

      case 1:
        this.advance(8);
        return;

      case 2:
        this.readBytes();
        return;

      case 5:
        this.advance(4);
        return;

      default:
        throw new Error(
          "Unsupported protobuf wire type",
        );
    }
  }
}
