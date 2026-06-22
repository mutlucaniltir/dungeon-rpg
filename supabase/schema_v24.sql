-- schema_v24: NPC Library — custom NPCs stored per campaign
alter table campaigns add column if not exists custom_npcs jsonb not null default '[]';
