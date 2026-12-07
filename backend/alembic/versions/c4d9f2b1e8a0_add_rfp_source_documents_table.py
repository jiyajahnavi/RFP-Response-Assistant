"""add_rfp_source_documents_table

Revision ID: c4d9f2b1e8a0
Revises: b8e4c1a9d3f2
Create Date: 2026-12-07 01:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4d9f2b1e8a0"
down_revision: Union[str, Sequence[str], None] = "b8e4c1a9d3f2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create rfp_source_documents table to keep client RFP PDFs separate from Company Knowledge Base."""
    op.create_table(
        "rfp_source_documents",
        sa.Column("SourceDocId", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("RfpId", sa.Integer(), nullable=False),
        sa.Column("FileName", sa.String(length=255), nullable=False),
        sa.Column("FileType", sa.String(length=20), nullable=False),
        sa.Column("FileSizeBytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("StoragePath", sa.String(length=500), nullable=True),
        sa.Column("UploadedDate", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["RfpId"], ["rfps.RfpId"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("SourceDocId"),
    )
    op.create_index(op.f("ix_rfp_source_documents_SourceDocId"), "rfp_source_documents", ["SourceDocId"], unique=False)
    op.create_index(op.f("ix_rfp_source_documents_RfpId"), "rfp_source_documents", ["RfpId"], unique=False)


def downgrade() -> None:
    """Drop rfp_source_documents table."""
    op.drop_index(op.f("ix_rfp_source_documents_RfpId"), table_name="rfp_source_documents")
    op.drop_index(op.f("ix_rfp_source_documents_SourceDocId"), table_name="rfp_source_documents")
    op.drop_table("rfp_source_documents")
