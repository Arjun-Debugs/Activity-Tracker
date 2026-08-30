"""
Seed script — creates realistic demo data for Novintix Activity & Action Item Tracker.
Usage: python -m app.seed
"""
import asyncio
from datetime import date, timedelta
import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import AsyncSessionLocal, engine, Base
from app.models.models import (
    User, Team, Client, Activity, ActionItem, TaskComment,
    UserRole, ActivityType, Priority, TaskStatus, activity_participants, action_item_assignees
)
from app.core.security import hash_password
from sqlalchemy import select, insert, delete


async def seed():
    async with AsyncSessionLocal() as db:
        # Check if already seeded - wipe and reseed for rich new dataset
        print("Resetting database to seed fresh realistic demo dataset...")
        
        # Clear existing tables in correct order
        await db.execute(delete(TaskComment))
        await db.execute(delete(action_item_assignees))
        await db.execute(delete(ActionItem))
        await db.execute(delete(activity_participants))
        await db.execute(delete(Activity))
        await db.execute(delete(Client))
        await db.execute(delete(User))
        await db.execute(delete(Team))
        await db.commit()

        # ─── 1. Teams (5 distinct operational units) ───────────────────────────
        teams_data = [
            ("Sales — East", str(uuid.uuid4())),
            ("Sales — West", str(uuid.uuid4())),
            ("Customer Success", str(uuid.uuid4())),
            ("Internal Tools & Platform", str(uuid.uuid4())),
            ("Strategic Partnerships", str(uuid.uuid4())),
        ]
        teams = {}
        for name, tid in teams_data:
            t = Team(id=tid, name=name)
            db.add(t)
            teams[name] = t
        await db.flush()

        # ─── 2. Users ─────────────────────────────────────────────────────────
        # Admin
        admin = User(
            id=str(uuid.uuid4()),
            name="Novintix Admin",
            email="admin@activitytracker.com",
            password_hash=hash_password("Admin@123"),
            role=UserRole.admin,
            is_active=True,
        )
        db.add(admin)

        # Managers
        managers_data = [
            ("Alice Manager", "alice@activitytracker.com", teams["Sales — East"].id),
            ("Bob Manager", "bob@activitytracker.com", teams["Sales — West"].id),
            ("Charlotte Lee", "charlotte@activitytracker.com", teams["Customer Success"].id),
            ("Dan Reynolds", "dan@activitytracker.com", teams["Internal Tools & Platform"].id),
            ("Elena Rostova", "elena@activitytracker.com", teams["Strategic Partnerships"].id),
        ]
        mgrs = {}
        for name, email, tid in managers_data:
            u = User(
                id=str(uuid.uuid4()),
                name=name,
                email=email,
                password_hash=hash_password("Manager@123"),
                role=UserRole.manager,
                team_id=tid,
                is_active=True,
            )
            db.add(u)
            mgrs[name] = u
        await db.flush()

        # Employees
        employees_data = [
            # Sales East (under Alice)
            ("Carol Employee", "carol@activitytracker.com", teams["Sales — East"].id, mgrs["Alice Manager"].id),
            ("Dave Employee", "dave@activitytracker.com", teams["Sales — East"].id, mgrs["Alice Manager"].id),
            ("Frank East", "frank@activitytracker.com", teams["Sales — East"].id, mgrs["Alice Manager"].id),
            # Sales West (under Bob)
            ("Grace West", "grace@activitytracker.com", teams["Sales — West"].id, mgrs["Bob Manager"].id),
            ("Henry West", "henry@activitytracker.com", teams["Sales — West"].id, mgrs["Bob Manager"].id),
            ("Ian West", "ian@activitytracker.com", teams["Sales — West"].id, mgrs["Bob Manager"].id),
            # Customer Success (under Charlotte)
            ("Jack Sullivan", "jack@activitytracker.com", teams["Customer Success"].id, mgrs["Charlotte Lee"].id),
            ("Karen Vance", "karen@activitytracker.com", teams["Customer Success"].id, mgrs["Charlotte Lee"].id),
            ("Leo Tanaka", "leo@activitytracker.com", teams["Customer Success"].id, mgrs["Charlotte Lee"].id),
            # Internal Tools (under Dan)
            ("Maya Patel", "maya@activitytracker.com", teams["Internal Tools & Platform"].id, mgrs["Dan Reynolds"].id),
            ("Noah Chen", "noah@activitytracker.com", teams["Internal Tools & Platform"].id, mgrs["Dan Reynolds"].id),
            ("Olivia Scott", "olivia@activitytracker.com", teams["Internal Tools & Platform"].id, mgrs["Dan Reynolds"].id),
            # Partnerships (under Elena)
            ("Peter Bailey", "peter@activitytracker.com", teams["Strategic Partnerships"].id, mgrs["Elena Rostova"].id),
            ("Quinn Adams", "quinn@activitytracker.com", teams["Strategic Partnerships"].id, mgrs["Elena Rostova"].id),
        ]
        emps = {}
        all_emp_list = []
        for name, email, tid, mid in employees_data:
            u = User(
                id=str(uuid.uuid4()),
                name=name,
                email=email,
                password_hash=hash_password("Employee@123"),
                role=UserRole.employee,
                team_id=tid,
                manager_id=mid,
                is_active=True,
            )
            db.add(u)
            emps[name] = u
            all_emp_list.append(u)
        await db.flush()

        # ─── 3. Clients (External & Internal) ──────────────────────────────────
        clients_data = [
            # External Healthcare / Enterprise
            ("Medtronic", "Medical Devices", False, "Daniel Kearney", "d.kearney@medtronic.com", mgrs["Alice Manager"].id),
            ("Pfizer", "Pharmaceuticals", False, "Satya Menon", "satya.menon@pfizer.com", mgrs["Alice Manager"].id),
            ("Stryker", "Medical Tech", False, "Priya Sharma", "psharma@stryker.com", mgrs["Bob Manager"].id),
            ("GE Healthcare", "Healthcare Diagnostics", False, "Tom Bianchi", "tbianchi@gehealthcare.com", mgrs["Bob Manager"].id),
            ("Abbott", "Diagnostics & Devices", False, "Karthik Rao", "karthik.rao@abbott.com", mgrs["Alice Manager"].id),
            ("Mayo Clinic", "Hospital & Research", False, "Dr. Robert Hayes", "hayes.robert@mayo.edu", mgrs["Elena Rostova"].id),
            ("Acme Corporation", "Enterprise Technology", False, "John Smith", "john.smith@acme.com", admin.id),
            ("Global Industries", "Industrial Automation", False, "Sarah Johnson", "sarah.j@global.com", mgrs["Bob Manager"].id),
            # Internal Tooling Accounts
            ("Internal Tooling & Automation", "Internal", True, None, None, mgrs["Dan Reynolds"].id),
            ("Core Platform & Infrastructure", "Internal", True, None, None, mgrs["Dan Reynolds"].id),
            ("Security & Compliance Program", "Internal", True, None, None, admin.id),
        ]
        clients = {}
        for name, ind, is_int, cname, cemail, cby in clients_data:
            c = Client(
                id=str(uuid.uuid4()),
                name=name,
                industry=ind,
                is_internal=is_int,
                primary_contact_name=cname,
                primary_contact_email=cemail,
                created_by=cby,
            )
            db.add(c)
            clients[name] = c
        await db.flush()

        today = date.today()

        # ─── 4. Activities (20+ spread across past 60 days) ───────────────────
        activities_data = [
            # Recent & Today
            (ActivityType.call, "Q3 Executive Review — Abbott", "Quarterly executive touchpoint on platform adoption and SLA compliance", today, mgrs["Alice Manager"].id, clients["Abbott"].id, [emps["Carol Employee"], emps["Dave Employee"]]),
            (ActivityType.meeting, "Integration Architecture Workshop — GE Healthcare", "Deep dive on PACS integration and real-time event streaming", today - timedelta(days=1), mgrs["Bob Manager"].id, clients["GE Healthcare"].id, [emps["Grace West"], emps["Maya Patel"]]),
            (ActivityType.discussion, "Weekly Platform Engineering Standup", "Reviewing cluster scaling, latency bottlenecks, and Sprint 24 deliverables", today, mgrs["Dan Reynolds"].id, clients["Internal Tooling & Automation"].id, [emps["Maya Patel"], emps["Noah Chen"], emps["Olivia Scott"]]),
            (ActivityType.meeting, "Annual Vendor Renewal — Pfizer", "Commercial review and multi-year contract expansion discussion", today - timedelta(days=2), mgrs["Alice Manager"].id, clients["Pfizer"].id, [emps["Frank East"], emps["Carol Employee"]]),
            (ActivityType.call, "Stryker Migration Check-in", "Status update on tenant data migration to v2 pipeline", today - timedelta(days=3), mgrs["Bob Manager"].id, clients["Stryker"].id, [emps["Henry West"]]),
            (ActivityType.meeting, "Medtronic Device Telemetry Demo", "Demonstrated connected device telemetry streaming and alerting workflow", today - timedelta(days=5), emps["Carol Employee"].id, clients["Medtronic"].id, [emps["Carol Employee"], mgrs["Alice Manager"]]),
            (ActivityType.discussion, "Customer Escalation Retrospective", "Post-mortem on incident INC-4412 with Customer Success team", today - timedelta(days=6), mgrs["Charlotte Lee"].id, clients["Global Industries"].id, [emps["Jack Sullivan"], emps["Karen Vance"]]),
            (ActivityType.call, "Mayo Clinic Research Partnership Kickoff", "Scoping clinical trials analytics integration with Mayo informatics group", today - timedelta(days=8), mgrs["Elena Rostova"].id, clients["Mayo Clinic"].id, [emps["Peter Bailey"]]),
            (ActivityType.meeting, "SOC2 Type II Audit Preparation", "Auditor evidence gathering and access review with security lead", today - timedelta(days=10), admin.id, clients["Security & Compliance Program"].id, [mgrs["Dan Reynolds"], emps["Noah Chen"]]),
            (ActivityType.call, "Acme Corp Quarterly Business Review", "Presented ROI metrics and expansion roadmap for EMEA region", today - timedelta(days=12), mgrs["Bob Manager"].id, clients["Acme Corporation"].id, [emps["Grace West"], emps["Ian West"]]),
            (ActivityType.discussion, "Database Sharding & Read Replica Strategy", "Technical evaluation of SQLite WAL mode vs distributed read scaling", today - timedelta(days=15), mgrs["Dan Reynolds"].id, clients["Core Platform & Infrastructure"].id, [emps["Maya Patel"], emps["Olivia Scott"]]),
            (ActivityType.meeting, "Customer Success Onboarding — Stryker Team", "Onboarding Stryker regional clinical leads onto dashboard", today - timedelta(days=18), mgrs["Charlotte Lee"].id, clients["Stryker"].id, [emps["Leo Tanaka"], emps["Karen Vance"]]),
            (ActivityType.call, "Strategic Partner Sync — Mayo Clinic", "Bi-weekly co-development sync on predictive modeling algorithms", today - timedelta(days=22), emps["Peter Bailey"].id, clients["Mayo Clinic"].id, [mgrs["Elena Rostova"], emps["Quinn Adams"]]),
            (ActivityType.meeting, "Pfizer Security Review", "Vendor risk assessment review with Pfizer Infosec committee", today - timedelta(days=28), admin.id, clients["Pfizer"].id, [mgrs["Alice Manager"], emps["Noah Chen"]]),
            (ActivityType.call, "GE Healthcare Pilot Expansion Call", "Discussing expansion of pilot to 3 additional regional diagnostic clinics", today - timedelta(days=35), mgrs["Bob Manager"].id, clients["GE Healthcare"].id, [emps["Grace West"]]),
            (ActivityType.meeting, "Global Industries Kickoff", "Initial requirements gathering for plant floor sensory logging", today - timedelta(days=45), mgrs["Alice Manager"].id, clients["Global Industries"].id, [emps["Dave Employee"]]),
            (ActivityType.call, "Medtronic Architecture Alignment", "Initial architectural overview and data privacy requirements", today - timedelta(days=55), mgrs["Alice Manager"].id, clients["Medtronic"].id, [emps["Carol Employee"]]),
        ]

        activities = []
        for atype, title, desc, adate, created_by, client_id, participants in activities_data:
            act = Activity(
                id=str(uuid.uuid4()),
                type=atype,
                title=title,
                description=desc,
                activity_date=adate,
                created_by=created_by,
                client_id=client_id,
            )
            db.add(act)
            activities.append((act, participants))
        await db.flush()

        # Link participants
        part_rows = []
        for act, plist in activities:
            for p in plist:
                part_rows.append({"activity_id": str(act.id), "user_id": str(p.id)})
        if part_rows:
            await db.execute(insert(activity_participants), part_rows)

        # ─── 5. Action Items (Overdue, Due Today, Due Soon, Completed) ────────
        act_map = {act.title: act for act, _ in activities}

        action_items_spec = [
            # Overdue Items (Red badges, past due dates)
            (
                act_map["Integration Architecture Workshop — GE Healthcare"].id,
                "Finalize PACS HL7 connector specification",
                "Complete technical specs for DICOM/HL7 interface and share with GE engineering.",
                [emps["Grace West"], emps["Maya Patel"]],
                mgrs["Bob Manager"].id,
                today - timedelta(days=3),
                "17:00",
                Priority.high,
                TaskStatus.in_progress,
            ),
            (
                act_map["Customer Escalation Retrospective"].id,
                "Deliver root cause analysis document to Global Industries",
                "Summarize root cause of ingestion delay and remediation actions taken.",
                [emps["Jack Sullivan"]],
                mgrs["Charlotte Lee"].id,
                today - timedelta(days=2),
                "12:00",
                Priority.high,
                TaskStatus.todo,
            ),
            (
                act_map["Annual Vendor Renewal — Pfizer"].id,
                "Redline MSA Section 4.2 data residency terms",
                "Legal review of revised European data storage commitments.",
                [emps["Frank East"], emps["Carol Employee"]],
                mgrs["Alice Manager"].id,
                today - timedelta(days=1),
                "15:30",
                Priority.high,
                TaskStatus.blocked,
            ),
            # Due Today (Amber badge, urgency label "Due today" / "Due in X hours")
            (
                act_map["Q3 Executive Review — Abbott"].id,
                "Send executive summary deck to Karthik Rao",
                "Export Q3 KPI charts and email finalized PDF to client leadership.",
                [emps["Carol Employee"]],
                mgrs["Alice Manager"].id,
                today,
                "16:00",
                Priority.high,
                TaskStatus.in_progress,
            ),
            (
                act_map["Weekly Platform Engineering Standup"].id,
                "Deploy indexing optimization patch to staging",
                "Apply SQLite WAL checkpointing and index coverage patch in staging environment.",
                [emps["Noah Chen"], emps["Olivia Scott"]],
                mgrs["Dan Reynolds"].id,
                today,
                "18:00",
                Priority.medium,
                TaskStatus.todo,
            ),
            # Due Soon (Within 24-48h - Amber badge)
            (
                act_map["Stryker Migration Check-in"].id,
                "Validate batch migration checksums for Stryker dataset",
                "Verify hash integrity on all transferred telemetry archive records.",
                [emps["Henry West"]],
                mgrs["Bob Manager"].id,
                today + timedelta(days=1),
                "14:00",
                Priority.high,
                TaskStatus.todo,
            ),
            (
                act_map["Medtronic Device Telemetry Demo"].id,
                "Configure dedicated demo sandbox for Medtronic trial group",
                "Provision isolated tenant environment with simulated ECG data feeds.",
                [emps["Carol Employee"], emps["Dave Employee"]],
                mgrs["Alice Manager"].id,
                today + timedelta(days=2),
                "11:00",
                Priority.medium,
                TaskStatus.in_progress,
            ),
            (
                act_map["Mayo Clinic Research Partnership Kickoff"].id,
                "Draft collaborative research agreement terms",
                "Outline IP ownership and compute resource allocation for joint study.",
                [emps["Peter Bailey"], emps["Quinn Adams"]],
                mgrs["Elena Rostova"].id,
                today + timedelta(days=2),
                "17:00",
                Priority.high,
                TaskStatus.todo,
            ),
            # Due in Future (Neutral badge)
            (
                act_map["SOC2 Type II Audit Preparation"].id,
                "Collect AWS IAM access logs and RBAC role export",
                "Collate quarter-end user access recertifications for external auditors.",
                [emps["Noah Chen"], admin],
                admin.id,
                today + timedelta(days=7),
                "17:00",
                Priority.high,
                TaskStatus.todo,
            ),
            (
                act_map["Customer Success Onboarding — Stryker Team"].id,
                "Schedule follow-up training for Stryker clinical nurses",
                "Coordinate 45-minute workflow walkthrough for night shift staff.",
                [emps["Karen Vance"], emps["Leo Tanaka"]],
                mgrs["Charlotte Lee"].id,
                today + timedelta(days=5),
                "10:00",
                Priority.low,
                TaskStatus.todo,
            ),
            (
                act_map["Database Sharding & Read Replica Strategy"].id,
                "Benchmark query performance under concurrent simulated load",
                "Execute Locust performance tests against analytics endpoints.",
                [emps["Maya Patel"]],
                mgrs["Dan Reynolds"].id,
                today + timedelta(days=6),
                "16:00",
                Priority.medium,
                TaskStatus.todo,
            ),
            (
                act_map["Acme Corp Quarterly Business Review"].id,
                "Prepare EMEA expansion pricing proposal",
                "Tiered pricing structure for 500+ additional user seats.",
                [emps["Ian West"]],
                mgrs["Bob Manager"].id,
                today + timedelta(days=8),
                "12:00",
                Priority.medium,
                TaskStatus.todo,
            ),
            # Completed Tasks (Green badges)
            (
                act_map["Medtronic Device Telemetry Demo"].id,
                "Record interactive telemetry demo walkthrough",
                "10-minute video recorded showcasing live event streaming.",
                [emps["Carol Employee"]],
                emps["Carol Employee"].id,
                today - timedelta(days=4),
                "15:00",
                Priority.medium,
                TaskStatus.done,
            ),
            (
                act_map["Integration Architecture Workshop — GE Healthcare"].id,
                "Send meeting notes and action plan to attendees",
                "Documented architectural decisions and circulated to GE leads.",
                [emps["Grace West"]],
                mgrs["Bob Manager"].id,
                today - timedelta(days=1),
                "11:00",
                Priority.low,
                TaskStatus.done,
            ),
            (
                act_map["Customer Success Onboarding — Stryker Team"].id,
                "Publish onboarding checklist to client portal",
                "Uploaded step-by-step setup guide and API reference links.",
                [emps["Leo Tanaka"]],
                mgrs["Charlotte Lee"].id,
                today - timedelta(days=16),
                "17:00",
                Priority.medium,
                TaskStatus.done,
            ),
            (
                act_map["Pfizer Security Review"].id,
                "Submit SOC2 compliance package to Pfizer vendor portal",
                "Uploaded certificates, pen test summaries, and encryption policies.",
                [emps["Noah Chen"]],
                admin.id,
                today - timedelta(days=26),
                "14:00",
                Priority.high,
                TaskStatus.done,
            ),
        ]

        ai_objs = []
        for act_id, title, desc, assigned_users, assigned_by, due, due_time, prio, status in action_items_spec:
            primary_id = str(assigned_users[0].id)
            ai = ActionItem(
                id=str(uuid.uuid4()),
                activity_id=act_id,
                title=title,
                description=desc,
                assigned_to=primary_id,
                assigned_by=assigned_by,
                due_date=due,
                due_time=due_time,
                priority=prio,
                status=status,
            )
            db.add(ai)
            ai_objs.append((ai, assigned_users))
        await db.flush()

        # Link multi-assignees
        ai_assignee_rows = []
        for ai, ulist in ai_objs:
            for u in ulist:
                ai_assignee_rows.append({"action_item_id": str(ai.id), "user_id": str(u.id)})
        if ai_assignee_rows:
            await db.execute(insert(action_item_assignees), ai_assignee_rows)

        # ─── 6. Comments on Tasks ─────────────────────────────────────────────
        comments_data = [
            (ai_objs[0][0].id, emps["Maya Patel"].id, "Reviewed the HL7 v2.5 schema — looks consistent with their EHR interface."),
            (ai_objs[0][0].id, mgrs["Bob Manager"].id, "Great progress, let's wrap this up before the Thursday call."),
            (ai_objs[2][0].id, emps["Carol Employee"].id, "Legal confirmed section 4.2 needs an addendum for GDPR data localization."),
            (ai_objs[3][0].id, emps["Carol Employee"].id, "Final figures verified. Ready for delivery."),
            (ai_objs[4][0].id, emps["Noah Chen"].id, "Staging migration tested cleanly. Deploying patch at 5 PM."),
        ]
        for aid, uid, ctext in comments_data:
            c = TaskComment(
                id=str(uuid.uuid4()),
                action_item_id=str(aid),
                user_id=str(uid),
                comment=ctext,
            )
            db.add(c)

        await db.commit()
        print("[SUCCESS] Database seeded with realistic Novintix demo dataset!")
        print(f"  Teams: {len(teams)}")
        print(f"  Users: 1 Admin, {len(mgrs)} Managers, {len(emps)} Employees")
        print(f"  Clients: {len(clients)} (including Internal accounts)")
        print(f"  Activities: {len(activities)}")
        print(f"  Action Items: {len(action_items_spec)}")
        print("\nDemo Credentials:")
        print("  Admin:    admin@activitytracker.com / Admin@123")
        print("  Manager:  alice@activitytracker.com / Manager@123 (Sales East)")
        print("  Manager:  bob@activitytracker.com   / Manager@123 (Sales West)")
        print("  Manager:  dan@activitytracker.com   / Manager@123 (Internal Tools)")
        print("  Employee: carol@activitytracker.com / Employee@123")
        print("  Employee: grace@activitytracker.com / Employee@123")


if __name__ == "__main__":
    asyncio.run(seed())
