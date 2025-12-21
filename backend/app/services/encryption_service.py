from cryptography.fernet import Fernet
from app.config import settings
import base64
import hashlib


class EncryptionService:
    """Service for encrypting/decrypting sensitive values using Fernet (AES-128)"""

    def __init__(self):
        # Derive Fernet key from SECRET_KEY using SHA-256
        key = hashlib.sha256(settings.SECRET_KEY.encode()).digest()
        self.fernet = Fernet(base64.urlsafe_b64encode(key))

    def encrypt(self, plaintext: str) -> str:
        """Encrypt a string value"""
        if not plaintext:
            return plaintext
        return self.fernet.encrypt(plaintext.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        """Decrypt an encrypted value"""
        if not ciphertext:
            return ciphertext
        return self.fernet.decrypt(ciphertext.encode()).decode()

    @staticmethod
    def mask_value(value: str, visible_chars: int = 4) -> str:
        """Mask a secret value for display, showing only last N characters"""
        if not value:
            return ""
        if len(value) <= visible_chars:
            return "*" * len(value)
        return "*" * (len(value) - visible_chars) + value[-visible_chars:]


# Singleton instance
encryption_service = EncryptionService()
