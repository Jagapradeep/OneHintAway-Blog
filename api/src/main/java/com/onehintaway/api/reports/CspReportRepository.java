package com.onehintaway.api.reports;

import java.sql.Timestamp;
import java.time.Instant;

import com.onehintaway.api.reports.CspReportParser.Violation;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The {@code csp_reports} table: one counted row per (directive, blocked, page). */
@Repository
class CspReportRepository {

	/** At most this many distinct rows; after that, only existing rows are counted. */
	static final int MAX_ROWS = 2000;

	private final JdbcClient jdbc;

	CspReportRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Counts one more of a known row, or adds the row while there is room.
	 * @return true when a new row was added (a kind of violation not seen before)
	 */
	boolean count(Violation v, Instant time) {
		Timestamp now = Timestamp.from(time);
		int updated = this.jdbc.sql("""
				update csp_reports set count = count + 1, last_seen = :now
				where directive = :directive and blocked = :blocked and page = :page
				""")
			.param("now", now)
			.param("directive", v.directive())
			.param("blocked", v.blocked())
			.param("page", v.page())
			.update();
		if (updated > 0) {
			return false;
		}
		int inserted = this.jdbc.sql("""
				insert into csp_reports (directive, blocked, page, first_seen, last_seen)
				select :directive, :blocked, :page, :now, :now
				where (select count(*) from csp_reports) < :max
				on conflict (directive, blocked, page) do update
				  set count = csp_reports.count + 1, last_seen = excluded.last_seen
				""")
			.param("directive", v.directive())
			.param("blocked", v.blocked())
			.param("page", v.page())
			.param("now", now)
			.param("max", MAX_ROWS)
			.update();
		return inserted > 0;
	}

}
