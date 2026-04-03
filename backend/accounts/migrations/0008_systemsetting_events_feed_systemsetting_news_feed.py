from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0007_eventregistration"),
    ]

    operations = [
        migrations.AddField(
            model_name="systemsetting",
            name="events_feed",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="systemsetting",
            name="news_feed",
            field=models.JSONField(blank=True, default=list),
        ),
    ]

